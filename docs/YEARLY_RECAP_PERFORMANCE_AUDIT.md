# Rà soát hiệu năng Yearly Recap

**Ngày rà soát** 02/12/2026 · **Bản mã** `feature/training-focus` tại commit nền `bc59837`, gồm các thay đổi Yearly Recap đang có trong workspace. **Thiết bị khảo sát** OPPO PHZ110, 1080 × 2376 px, mật độ Android ghi đè 480 dpi. Phần rà soát ban đầu mô tả mã trước khi sửa. Kết quả thực nghiệm mới nằm ngay dưới đây.

## Kết quả tối ưu confetti

Đã thay **76 Animated View mang hạt và 76 View con** bằng **một Canvas Skia với một Picture** dùng chung cho đầu phim và Coda. Bốn path, paint và recorder được tái sử dụng. Một worklet ghi hình mỗi frame từ cùng vị trí, góc xoay, opacity, scaleX và thứ tự vẽ của bản cũ. Canvas chỉ chiếm vùng cần hiển thị. Giữ nguyên cửa sổ xuất hiện, seed, cả bốn màu và thời điểm chuyển qua tunnel. [Phần vẽ](../mobile/src/modules/insights/YearlyRecapIntroEffects.tsx) · [Công thức chuyển động](../mobile/src/modules/insights/yearly-confetti-motion.ts)

### Đo trước và sau trên OPPO

Cùng app debug qua Metro, cùng sample Yearly Recap, hai lượt mở mỗi bản. Khung đo **4,9–6,2 giây tính từ frame đầu của modal**, gồm chữ năm và pháo giấy. Mỗi lượt dùng Perfetto FrameTimeline trên layer modal chính. Không quay video trong các lượt lấy số. Giữ cùng cách lọc khung như phần khảo sát và kiểm tra cả bốn trace đều không báo discard.

| Lượt | Khung trễ deadline của app | p95 duration | `doFrame` dài nhất trên main thread |
|---|---:|---:|---:|
| Trước 1 | 22/61 (36,1%) | 52,1 ms | 45,7 ms |
| Trước 2 | 24/58 (41,4%) | 47,6 ms | 45,2 ms |
| Sau 1 | 5/112 (4,5%) | 17,6 ms | 16,5 ms |
| Sau 2 | 7/110 (6,4%) | 18,3 ms | 15,2 ms |

Tỷ lệ gộp giảm từ **38,7% xuống 5,4%**. Trung vị của hai giá trị p95 mỗi bản giảm từ **49,9 ms xuống 18,0 ms**, khoảng **64%**. Số khung ghi nhận tăng từ 119 lên 222 trong hai cửa sổ có độ dài bằng nhau. Các số này mô tả lượt debug trên OPPO. Tunnel kế tiếp vẫn có khoảng **52% khung trễ** ở bản sau, nên vẫn cần tối ưu riêng. Chưa đo riêng burst ở Coda hoặc bản release.

Đã chạy **66 kiểm thử** của Insights và các mô hình Yearly Recap. Bài kiểm mới đối chiếu quỹ đạo của 76 hạt với công thức cũ theo bước 1/8 frame tham chiếu và kiểm tra mốc bắt đầu, kết thúc của cả hai burst. Kiểm tra kiểu dữ liệu và lint trên phần triển khai đều đạt.

### So sánh hình ảnh

Ảnh chụp trực tiếp trên OPPO tại hai frame tham chiếu giống nhau. Hạt đang bung ở frame 186, tiêu đề bắt đầu zoom ở frame 193. Công cụ cố định frame chỉ dùng cho lượt chụp riêng, sau đó mã phát bình thường được khôi phục. Vùng pixel màu của hạt chồng nhau **94,9% ở frame 186** và **93,4% ở frame 193**, tính theo giao trên hợp của mặt nạ bão hòa trong vùng cắt. Khác biệt nhỏ thấy được nằm chủ yếu ở viền hạt do cách raster của Skia và View. Chỉ số này dùng để đối chiếu hai ảnh, không đại diện cho toàn bộ animation.

![So sánh confetti trước và sau trên OPPO ở frame 186 và 193](reference/yearly-confetti-before-after.png)

## Kết luận

**Ưu tiên giảm lượng ảnh phải giải mã và giữ sống cùng lúc.** Dải ảnh theo tháng và cú lao qua ảnh cùng dùng một tập ảnh lớn qua hai đường nạp khác nhau. Cuối đoạn mở đầu, bức tường đã dùng một Atlas và một bộ transform nên kiến trúc vẽ đúng hướng. Phần còn lại cần tối ưu là lúc tạo atlas, bộ nhớ giữ ảnh nguồn và việc cập nhật hơn 780 transform khi lớp tường vẫn đang chạy.

**Trên lượt đo Android debug, đoạn chữ năm + confetti trễ nặng nhất**, tiếp theo là tunnel và đoạn wall đi cùng bộ đếm/thẻ habit. Nên làm thử confetti trong một Canvas song song với việc giảm tải ảnh. Có thể giữ cảm giác gần như y hệt nếu giữ nguyên ảnh, crop, thứ tự, keyframe, easing và thời điểm cắt.

| Ưu tiên | Việc làm | Nhắm vào | Mức giữ hình dự kiến |
|---|---|---|---|
| P0 | Chia ảnh theo cảnh và theo kích thước hiển thị, đặt ngân sách nạp và hủy theo phiên | Mở Recap, dải tháng, tunnel, replay, peak bộ nhớ | Cùng ảnh và cùng crop. Cần A/B ở vùng phóng lớn |
| P0 | Giữ thứ tự sprite và dựng atlas một lần cho mỗi bộ ảnh | Khởi động wall, tránh dựng lại và đảo ảnh khi decoder trả về chậm | Có thể giữ nguyên vị trí/ảnh, kể cả ảnh chuyển tiếp |
| P1 | Giảm cập nhật từng frame của wall, sau đó thử culling có kiểm chứng | Ảnh bung ra, bộ đếm, thẻ habit, cú thoát khỏi wall | Công thức tương đương. Culling cần kiểm chứng mép viewport |
| P1 | Dùng texture làm mờ sẵn cho lớp ảnh gần, giữ blur nền của flipbook ở độ phân giải thấp | Tunnel và flipbook dự phòng | Gần như y hệt nếu khớp crop, sigma và tỷ lệ |
| P0 thử nghiệm / P1 | Thử gộp confetti trước vì số đo, sau đó gộp bộ đếm và tách Canvas của cảnh đã rời màn | Pháo giấy đầu và cuối, đỉnh wall + counter | Giữ hình dáng, seed, thứ tự, chuyển động và keyframe |
| P2 | Rà nạp dữ liệu trước khi mở, các scene phụ, text reveal, ảnh ở Journal và Coda | Tap đến khung đầu và các đoạn chuyển cảnh nửa sau | Thay kỹ thuật hiển thị, giữ thiết kế |

P0–P2 phản ánh thứ tự thực hiện đề xuất. Số lượng ảnh, tile và node dưới đây lấy từ mã hoặc tài nguyên. Ước lượng pixel không đại diện cho PSS hay GPU memory trên máy. Mức cải thiện cần đo bằng A/B.

## Phạm vi và đường chạy

- [Insights](../mobile/src/screens/insights.tsx) dòng 105–139 tổng hợp năm từ các tháng và tạo workout story khi mở. [Cover](../mobile/src/modules/insights/YearlyRecapCover.tsx) là SVG tĩnh trong carousel. [Modal](../mobile/src/modules/insights/YearlyFlipbookModal.tsx) dòng 75–181 chọn giữa story, flipbook và trạng thái thiếu ảnh.
- [Điều phối story](../mobile/src/modules/insights/YearlyRecapIntro.tsx) dòng 321–491 có ba hệ thời gian chính `elapsed`, `playback`, `clock` và các clock cục bộ cho Time, Activity, Workout và Milestones. `YearlyRecapScene` nhận clock, mốc bắt đầu/kết thúc và cửa sổ chuẩn bị. Các mốc dưới đây ghi **frame của cảnh** trừ khi có nói rõ là playback frame. `24fps` là đơn vị keyframe, còn `withTiming` cập nhật theo nhịp màn hình. Hai số đo này cần được ghi riêng.
- Dòng 218 của `insights.tsx` truyền `demoIntro` trực tiếp, nên lượt mở từ màn Insights hiện đi vào sample story. Nhánh dữ liệu cá nhân, ít ảnh và flipbook vẫn được rà theo mã để tránh đưa tối ưu chỉ đúng với sample.
- Đã chạy ba bộ kiểm thử `yearly-story-motion`, `yearly-milestones` và `yearly-workout-story` trên snapshot này. **48/48 bài đạt.** Các bài kiểm tra này bảo vệ công thức và lựa chọn dữ liệu. Chúng chưa bao phủ thời gian vẽ, decode, tải texture hoặc cảm nhận thị giác.

## Đo trực tiếp trên OPPO

Mở **Insights → Activity Recap 2026**, phát sample qua 14 nút tiếp tục, đến lúc rời thẻ Milestone cuối. Máy chạy **bản debug qua Metro**, pin khoảng 10%, không cắm sạc. Thu một trace Perfetto dài khoảng 125 giây, gồm FrameTimeline, process stats và scheduling/trace đồ hoạ. Đây là một lượt khảo sát trên một máy. Cần đo lặp trên release trước khi kết luận phần trăm cải thiện hoặc xếp GPU/JS là nguyên nhân chính.

Đọc **3.589 bản ghi surface frame** có token riêng từ layer modal chính của `com.fitlens`. Bảng đếm bản ghi có nhãn `App Deadline Missed`, kể cả khi kèm nhãn khác. `Buffer Stuffing` xuất hiện rất thường xuyên trong lượt debug này nên được theo dõi riêng, không cộng chung để suy ra tỷ lệ rớt khung. Các giá trị p95/max là **duration của FrameTimeline slice**, không phải thời gian GPU thuần. Track render rate báo 90 Hz và expected slice của layer có duration 13,6 ms trong trace này. Khi so A/B ưu tiên chính deadline mà hệ thống báo. [Perfetto · FrameTimeline](https://perfetto.dev/docs/data-sources/frametimeline)

| Cửa sổ trong lượt đo | Frame app trễ deadline / số frame ghi nhận | p95 / max của slice |
|---|---:|---:|
| Chữ mở và mascot, khoảng 0–1,9 s | 10 / 85 (11,8%) | 21,1 / 50,5 ms |
| Dải tháng, khoảng 1,9–4,9 s | 13 / 229 (5,7%) | 23,1 / 81,9 ms |
| Chữ năm và confetti, khoảng 4,9–6,2 s | **28 / 32 (87,5%)** | **68,8 / 224,2 ms** |
| Tunnel, khoảng 6,2–8,0 s | **57 / 83 (68,7%)** | **33,1 / 60,7 ms** |
| Memories → Growth, khoảng 8,0–11,9 s | 17 / 262 (6,5%) | 21,9 / 147,5 ms |
| Wall bung và số chạy, khoảng 11,9–13,5 s | **36 / 97 (37,1%)** | 24,8 / 31,4 ms |
| Kết quả bộ đếm, khoảng 13,5–16,2 s | **58 / 139 (41,7%)** | 23,4 / 27,8 ms |
| Đoạn từ lần Continue đầu đến checkpoint habit | **138 / 264 (52,3%)** | 23,6 / 51,6 ms |
| Annual stories, hai đoạn từ checkpoint | 73 / 455 (16,0%) | p95 từng đoạn 23,9 và 27,1 ms |
| Collage → Time active | 37 / 535 (6,9%) | 18,7 / 41,1 ms |
| Energy / Places | 13 / 327 (4,0%) | p95 từng đoạn 15,6 và 16,9 ms |
| Workout Chat → thẻ workout đầu | 20 / 670 (3,0%) | 16,1 / 144,8 ms |
| Hai lần đổi thẻ workout tiếp theo | 4 / 70 (5,7%) | p95 từng đoạn 41,7 và 31,6 ms |
| Journal → bìa | 13 / 208 (6,2%) | 19,2 / 35,3 ms |
| Ba lần mở hoặc chuyển thẻ Milestone | 14 / 101 (13,9%) | p95 từng đoạn 22,6, 21,9 và 25,9 ms |

Các cửa sổ mở đầu tính xấp xỉ từ frame đầu tiên của modal, dựa trên `openingStoryFrame` và `recapElapsedFrame`. Các đoạn sau được chia bằng thời điểm ngay trước lệnh chạm Continue, có thể gồm một số frame của thao tác với nút và điểm dừng. Ở khoảng **6,07 s**, trace còn thấy một `Choreographer#doFrame` dài **216,9 ms**, trong đó lát `animation` trên main thread dài **215,3 ms**. Đây là bằng chứng cần soi worklet, cập nhật view và phần chuẩn bị/cắt cảnh trong cùng cửa sổ, chưa đủ để quy toàn bộ spike cho confetti.

**Bộ nhớ trong chính lượt này.** Counter `Bitmap Memory` của Android đạt **91,2 MiB** khoảng 5,48 s và `HWUI All Memory` đạt **92,7 MiB** khoảng 15,86 s. Hai counter có thể chồng nhau, nên không cộng. RSS **toàn process** tăng từ khoảng **558 MiB** trước lúc mở lên khoảng **1.039 MiB** lúc 6,97 s và có đỉnh khoảng **1.295 MiB** về cuối phần Milestones. Đỉnh anonymous RSS khoảng **680 MiB**. Bao gồm cả native/JS, các trang file đã map và phần app khác đang ở trong process. Các số này chưa quy riêng được bao nhiêu cho bitmap Skia, ảnh RN hay cache, cũng chưa đủ để kết luận rò bộ nhớ. Dùng chúng để chọn vùng cần đo thêm và đo lại vòng thoát/mở nhiều lần.

**Phạm vi chưa được đo.** Lượt trace tới nút Continue của thẻ Milestone cuối chỉ còn 32 bản ghi modal trong khoảng ~0,5 s sau lần chạm đó. **Coda ribbon, badge, confetti cuối và wordmark được rà theo mã**, chưa có số đo đủ cho từng đoạn. Buffer thu ftrace có báo discard, nên attribution thread ở nửa sau cũng cần lượt riêng. Release, dữ liệu cá nhân và máy chậm hơn là các trường hợp phải có trong A/B. Máy còn khoảng 9% pin sau lượt đo.

### Bản đồ toàn bộ câu chuyện

| Phân đoạn | Chỗ bám trong mã | Rủi ro và quyết định |
|---|---|---|
| Carousel, cover, mở modal | `InsightsOverview.tsx:292`, `YearlyRecapCover.tsx:18`, `insights.tsx:105` | SVG tĩnh là ưu tiên thấp. Kiểm tra tổng hợp dữ liệu và lần mount đầu trước khi tối ưu hình bìa |
| Chữ mở, logo và mascot | `YearlyRecapIntro.tsx:471–627` | Hai phép đo layout khởi động clock. Giữ glyph, vị trí và crossfade. Tách lớp khi qua đoạn nếu trace cho thấy commit đáng kể |
| Dải ảnh tháng, số năm, confetti | `YearlyRecapIntro.tsx:127–264, 624–655` | Dải tháng mount tất cả nhóm ảnh trong một vùng dịch dọc. Confetti thêm 76 View động khi chữ năm đang zoom |
| Tunnel ảnh | `YearlyRecapIntroEffects.tsx:33–166` | 78 tile được vẽ từ tối đa 78 ảnh riêng biệt. Chín tile có blur. Phần lớn ảnh đã được yêu cầu nạp từ đầu |
| Memories, Beginnings, Growth | `YearlyRecapStory.tsx:100–468` | Nhiều Image và lớp transform chồng theo cửa sổ chuyển cảnh. Ưu tiên chọn đúng cỡ ảnh và tái dùng crop |
| Wall, bộ đếm, activity mix, habit card | `RecapPhotoWall.tsx:23–175`, `YearlyRecapStory.tsx:470–797` | Đỉnh của đoạn mở đầu. Nơi chồng Atlas, text, biểu đồ và lớp chuyển sang ảnh kỷ niệm |
| Distance/Elevation, Moments, collage | `YearlyRecapMoments.tsx:36–419`, `YearlyAnnualStoryCard.tsx:24–143` | Track Skia, ảnh điểm nhấn, sticker và các cột ảnh cùng hoạt động ở một số chuyển cảnh. Cần kiểm tra 0/1/2 annual story vì thời lượng đổi |
| Time active, Energy, Places | `YearlyTimeScene.tsx:30–209`, `YearlyActivityScenes.tsx:25–222` | Đã dùng `Path.end` hay transform cho nhiều chuyển động. Rà đoạn Time giao với Energy/Places và giới hạn kích thước ảnh đỉnh |
| Workout Chat, thẻ workout hoặc Highlights | `YearlyWorkoutChat.tsx:16–128`, `YearlyWorkoutStories.tsx:87–260`, `YearlyRecapHighlights.tsx:164–576` | Cần kiểm tra cả hai nhánh. Chat mô phỏng là hiệu ứng tại chỗ. Nặng tiềm năng ở nhiều thẻ chuẩn bị cùng lúc, bản đồ cơ SVG hai mặt và ảnh trong Highlights |
| Journal, handoff và bìa | `YearlyRecapJournal.tsx:93–737` | Layout động ở đoạn gõ chữ và thanh reveal trên nhánh Journal đầy đủ. Có ảnh và lớp bìa được tạo trước khi lộ |
| Milestones | `YearlyRecapMilestones.tsx:22–87` | Đã mount từng thẻ theo cửa sổ hẹp. Giữ cử chỉ, điểm dừng, z-order và chuyển ảnh từ bìa vào thẻ |
| Coda Gallery, badge, pháo giấy lần hai, logo kết | `YearlyCodaGallery.tsx:17–228`, `YearlyCodaBrand.tsx:39–187` | 21 tile ribbon, hai ảnh trong clip SVG của số năm, rồi confetti 76 hạt. Cửa sổ chuyển tiếp là điểm đo chính |
| Flipbook nền mờ/trạng thái ít ảnh | `YearlyFlipbookModal.tsx:89–113, 153–270` | Nhánh riêng. Nạp ảnh theo danh sách, nền Skia full-screen blur 42 và kính nhỏ. Đo riêng nếu nhánh này được mở lại trong hành trình chính |

## Các đề xuất và cách sửa

### 1. Dải tháng và cache ảnh theo vai trò · P0

**Bằng chứng.** [MonthStrip](../mobile/src/modules/insights/YearlyRecapIntro.tsx) dòng 162–263 map toàn bộ nhóm tháng vào một `Animated.View`; tối đa 9 ảnh/tháng. Phiên sample có tối đa 12 tháng trong dải, còn dữ liệu cá nhân lọc theo tháng và URI. `resizeMethod="resize"` là một điểm tốt trên Android vì có thể giảm cỡ ảnh cho RN Image, nhưng các ảnh vẫn cùng vào cây component và pipeline riêng. Sau đó [RecapPhotoTunnel](../mobile/src/modules/insights/YearlyRecapIntroEffects.tsx) dòng 87–166 cũng mount `SkiaPhotoPreloader` cho mọi ảnh đã chọn từ đầu. Batching callback bằng `requestAnimationFrame` giảm nhiều lần `setState` liên tiếp, còn `useImage` tại [squircle-geometry.ts](../mobile/src/modules/insights/squircle-geometry.ts) dòng 72–85 vẫn nhận nguồn ảnh gốc mà không có kích thước đích riêng cho recap.

**Định lượng.** 98 JPEG trong `assets/recap-intro` cộng lại **5,09 MiB trên đĩa**. Nếu giải mã toàn bộ thành pixel 32 bit, tổng pixel tương đương **103,90 MiB**, nằm ngoài các cấp phát phụ. Phần lớn ảnh có cạnh dài 640 px. Với 78 ảnh cỡ 640 × 427, quy mô lý thuyết khoảng **81,3 MiB** cho một bản pixel 32 bit của mỗi ảnh. Ảnh check-in có [giới hạn cạnh dài 1080 px](../mobile/android/app/src/main/java/com/fitlens/checkin/CheckInPhotoModule.kt), nên biến thể dữ liệu thật có thể cao hơn sample. Memory thực còn phụ thuộc kích thước ảnh, downsample của loader, cache, upload GPU, stride và thời điểm thu hồi. Quy tắc tính là `rộng_px × cao_px × 4`. [Android Developers · Loading large bitmaps efficiently](https://developer.android.com/topic/performance/graphics/load-bitmap)

**Cách sửa.**

1. Trong `MonthStrip`, tính trước `top` và `bottom` của từng tháng từ đúng geometry hiện tại. Dựa vào hàm `stripPosition` để tính cửa sổ mount theo viewport và vận tốc. Giữ chiều cao, khoảng cách và mốc của các tháng đã rời màn bằng spacer tĩnh. Một báo hiệu sang JS ở lúc cửa sổ đổi tháng là đủ. Với đoạn cuộn tăng tốc, tính cả phần viewport sẽ đi qua trong khoảng đủ để ảnh sẵn sàng. Đừng dùng cửa sổ cố định ±1 tháng nếu A/B cho thấy ảnh trống ở lúc cuộn nhanh.
2. Dành ba biến thể ảnh cho ba vai trò: **mosaic/atlas**, **tile đang đến gần**, **ảnh hero**. Điểm xuất phát để thử là cell 96 px giữ nguyên cho atlas, ảnh nhỏ cạnh dài 128–192 px cho tile thật sự nhỏ, còn ảnh tunnel theo kích thước lớn nhất mà tile còn thấy rõ. Tính theo pixel vật lý, tỷ lệ crop `cover`, độ phóng và DPR. Các ảnh trong Memories, ảnh highlight và bìa/Milestones giữ nguồn lớn nếu mẫu nhỏ lộ mềm. Tính từng nhóm, tránh áp chung 128 px lên cả tunnel. Android có thể dùng `ImageDecoder.setTargetSize` hoặc loader có resize trong decode. Resize sau khi decode vẫn trả chi phí đọc ảnh gốc.
3. Dùng một loader theo phiên Recap, khử trùng lặp bằng `sourceKey + biến thể + crop/size bucket`, ưu tiên ảnh sắp xuất hiện và giới hạn đồng thời. Mốc thử ban đầu là 2–4 decode chạy cùng lúc, tăng/giảm bằng trace. Với ảnh người dùng, giữ nguồn và metadata gốc. Derivative chỉ nằm trong cache riêng tư của app, được hủy theo vòng đời ảnh hoặc phiên. Đừng giữ đồng thời bản RN Image và Skia của cả bộ ảnh chỉ để chúng có thể hiện trong một cảnh sau.
4. Tính lịch lấy texture tunnel sau lớp mở và bảo đảm các band đầu sẵn trước frame 199. Cho wall một danh sách đầu vào rõ ràng để tải thumbnail trước khi wall mount. Ưu tiên asset cho cảnh đang tới, hoãn phần không cần ngay. Với lỗi URI, dùng đúng chính sách fallback hiện hành và giữ vị trí sprite ổn định.

**Kiểm tra tương đương.** Quay riêng các mốc 81–103 và đoạn đi qua các tháng giữa năm. Ảnh xuất hiện theo đúng thứ tự, không lộ placeholder, không đổi crop hay số cột, không làm sai vị trí tháng cuối. Thử app khởi động lạnh, ảnh URI thật, ảnh đã xoá và replay.

### 2. Atlas wall cố định và rẻ hơn khi chạy · P0/P1

**Bằng chứng.** [RecapPhotoWall](../mobile/src/modules/insights/RecapPhotoWall.tsx) dòng 18–57 đã ghép ảnh thành atlas với cell 96 px và gutter 2 px. Dòng 96–127 dùng `useRSXformBuffer` và một `Atlas`. Đây là chỗ nên giữ. Tuy nhiên dòng 155–170 debounce 140 ms theo mảng ảnh đã decode và nén `null` ra khỏi mảng. Nếu một đợt decode đến muộn sau khi đã vẽ, logic này có thể dựng lại atlas, đổi chiều dài/modulo ánh xạ ảnh và đổi ảnh trên tile đang hoạt động. Với tối đa 78 ảnh, bề mặt là **1000 × 800 px**, tương đương khoảng **3,05 MiB** pixel 32 bit trước khi tính bản sao hoặc texture GPU.

**Chi phí transform tính từ mã.** Với viewport tham chiếu 360 × 792 dp, `wallTiles` trả **784 tile** sau bộ lọc. Khi ngang 792 × 360 dp có **962 tile**. Phép tính offline dùng bounding box đã xoay, trước scale của lớp cha và chưa tính gradient che, cho khoảng **740** tile dọc giao viewport ở frame 450. Kết quả này cho thấy chỉ loại tile ngoài màn giảm khá ít ở đoạn đã ổn định. Số tile đo được không phải số draw call hay số tile được GPU raster hoá cuối cùng.

**Cách sửa.**

1. Khoá thứ tự sprite bằng `sourceKey`. Trả danh sách slot theo thứ tự input, trong đó slot ảnh lỗi có fallback cố định. Xây một atlas cho mỗi bộ nguồn trong phiên. Snapshot atlas đầy đủ trước lúc hiển thị, hoặc cho phép **một** lần thay atlas trước mốc xuất hiện. Với sample cố định, thử atlas pregenerated bằng đúng crop giữa, bán kính 9 px, cell và padding như hiện tại. Nếu ánh xạ sample chọn ảnh theo dữ liệu, dùng atlas có key toàn bộ sample hoặc giữ bước tạo một lần theo manifest đã chọn.
2. Đưa bước ghép raster ra khỏi đoạn cạnh frame 417. Nếu dùng worker/native thread, chỉ chuyển ảnh đã chuẩn bị xong về thread/context được Skia hỗ trợ. Tách build offscreen CPU và upload texture GPU khi profiling để biết lệnh nào thực sự chậm. Giữ nhất quán `featuredPhotoIndex`, ảnh trung tâm được bỏ khỏi atlas tại frame 583 và ảnh thẻ tiếp quản đúng lúc.
3. Rút công thức chung ra khỏi vòng tile. `wallFramePose` đã chia sẻ phần chung. Tiếp theo thử tính `sin(wobble)` và `cos(wobble)` một lần, rồi áp dụng `sin(w+a) = sin(w) cos(a) + cos(w) sin(a)` với `sin(a)`/`cos(a)` tính trước cho từng tile. Sau khi `settle === 1`, phần lớn tile không xoay. Với các tile đó, ghi hệ số `c=size/CELL,s=0` trực tiếp. Tránh cấp một tuple mới cho mọi tile bằng cách ghi vào buffer ngay trong hàm trả pose nếu profiler cho thấy allocation hoặc worklet đáng kể.
4. Chỉ thêm culling sau khi đo. Công thức bảo thủ là dùng bao trục sau xoay, scale của parent và một biên làm tròn. Đặt transform về zero cho tile không thể hiện trong viewport hoặc trước lúc grow, giữ thứ tự buffer. Tiling nhỏ hơn hay giảm số tile sẽ đổi mật độ, cần A/B riêng. Gradient che có vùng chuyển alpha nên visibility theo mép của gradient cũng cần kiểm chứng.

**Phương án cần A/B kỹ hơn.** Bake vùng tile ngoại vi đã ổn định thành vài mảng để pan/scale, giữ sprite động ở rìa gần và vùng quanh text. Phương án này bỏ rung nhỏ riêng của tile và có thể lộ chênh lệch ở lúc spacing biến thiên. Chỉ thử nếu sau ba bước đầu GPU vẫn trễ rõ.

### 3. Tunnel 78 ảnh và blur của lớp gần · P1

**Bằng chứng.** Tại [YearlyRecapIntroEffects](../mobile/src/modules/insights/YearlyRecapIntroEffects.tsx) dòng 33–84, mỗi `TunnelPhoto` tính pose, opacity và mảng transform, rồi vẽ qua clip bo tròn. Hằng số [yearly-intro-motion.ts](../mobile/src/modules/insights/yearly-intro-motion.ts) đặt 78 tile. Trong 78 tile, đúng **9 tile** có `depth < 0.46`, dùng `Blur blur={width * 0.0019} mode="clamp"`. Nhóm sáu tile ở chính giữa có depth 0.48 và giữ nét theo mã. Giữ đúng phân biệt này khi tối ưu.

**Cách sửa giữ gần như y hệt.**

- Bước ít đổi nhất là chuẩn bị sẵn crop `cover` của chín tile mờ, thực hiện blur đúng một lần vào texture clip-local, sau đó áp dụng cùng ma trận translate/scale/rotate và cùng clip/opacity. Tỷ lệ sigma cần chuyển từ dp sang pixel của texture đã tạo và cần xác minh tác dụng của ma trận trong Skia hiện tại. Nếu blur cũ biến thiên theo kích thước trên màn thay vì cùng biến thiên với local transform, thử hai biến thể sigma cho các dải độ sâu với chuyển mềm nhỏ. Chừa padding theo sigma, dùng edge clamp và giữ clip bo tròn sau blur để tránh viền. Mọi texture cần sẵn trước lúc tile đầu tiên lộ ra.
- Khi có profiler cho thấy overhead của nhiều node, gom các tile thường vào những lệnh vẽ chia sẻ texture/surface. `Atlas`/RSXform phù hợp cho translate + scale đều + rotate, nhưng opacity theo tile và crop bo tròn cần được biểu diễn đúng. Thử ghi sẵn crop/kênh alpha vào atlas và chỉ chọn Atlas khi blending từng sprite khớp. Nếu API không cho đúng opacity, giữ Group cho tile mờ và tile foreground, giảm tải nạp/blur trước.
- `projectTile` đã trả opacity bằng 0 cho tile ngoài màn. Có thể kiểm tra sớm để né một số tính toán và bỏ vẽ của tile rỗng. Cần profile để xác định Skia đã tự bỏ qua nhóm opacity-zero tốt tới đâu trên thiết bị mục tiêu. Không thay đổi thứ tự band, `tunnelCamera`, mức opacity hoặc ảnh được featured.

**Điểm so sánh.** Frame 199, 204, 211, 225, 240, 248 và 252. Soi viền tile lớn, độ mềm trong cú bay gần ống kính, nhịp chuyển về Memories và số tile thấy ở rìa.

### 4. Bộ đếm và confetti · P1

**Bộ đếm.** [YearlyRecapStory.tsx](../mobile/src/modules/insights/YearlyRecapStory.tsx) dòng 470–490, 691–727 tạo **24 CounterFrame** cho `[426, 450)`, mỗi frame có một Animated View tự ẩn/hiện. Toàn bộ node được dựng sẵn dù một lúc chỉ hiện một số, ngay lúc atlas còn bung. Thử dùng một node text Skia với `Math.floor(clock.value)`, kết hợp một label riêng. Dùng đúng hàm `activityCountAt` và `counterBox`, cùng baseline, font, căn cuối, spacing và giây xuất hiện đơn vị tại frame 427. Giữ gradient/scale của số cuối từ frame 450 trong lớp hiện hữu. Nếu text Skia khác glyph so với RN, phương án gần nhất là chụp các **giá trị hiển thị duy nhất** vào một atlas nhỏ từ đúng font và thay clip/sprite theo index, kể cả trạng thái không có đơn vị. Đo hình trước khi ưu tiên cách đơn giản hơn.

**Confetti.** [YearlyRecapIntroEffects.tsx](../mobile/src/modules/insights/YearlyRecapIntroEffects.tsx) dòng 168–259 có 76 Animated View, mỗi View còn chứa một View tiểu hình. Dùng lại ở đoạn title và tại [Coda Brand](../mobile/src/modules/insights/YearlyCodaBrand.tsx) dòng 172–176. Vẽ trong một Canvas nhỏ theo vùng thật sự có hạt. Giữ mảng seed, màu, tam giác/bo góc, tâm xoay, delay, độ tụt, scaleX rung, opacity và thứ tự chồng. Đổi độ sang radian khi cần. Trước tiên dùng cùng công thức và geometry Skia cho từng hạt bên trong Canvas, đo hiệu năng rồi mới thử batching. **RSXform chỉ có scale đều**. Nếu dùng atlas trực tiếp cho hạt rung ngang, hiệu ứng sẽ khác, trừ khi bake nhiều mức scaleX hoặc dùng ma trận hỗ trợ affine đầy đủ. Tạo một component dùng chung cho cả hai burst và tham số `start` như hiện tại.

### 5. Vòng đời cảnh, tính dữ liệu và nhánh phụ · P1/P2

**Scene manager.** [YearlyRecapScene.tsx](../mobile/src/modules/insights/YearlyRecapScene.tsx) đã unmount theo cửa sổ và chỉ gửi `runOnJS` khi đổi trạng thái. `PREPARE_FRAMES` mặc định là 72 frame tham chiếu, trong khi một số đoạn dùng 10–36. Những con số này chạy trên các clock đã remap, nên độ chuẩn bị thực tế có thể khác 3 giây, đặc biệt ở cut ngắn, checkpoint hoặc replay.

- Tách chuẩn bị asset ra khỏi mount UI. Các scene ảnh được quyền có lookahead dài, còn text/icon được mount gần thời điểm xuất hiện. Theo dõi thời gian thật từ prepare đến frame đầu. Không thay đồng loạt 72 thành một hằng số nhỏ.
- Trong `YearlyRecapIntro`, wrapper tunnel/preloader sống đến `OPENING.memoryGone=696` vì truyền `images` cho story. Sau frame cần cho atlas, bỏ quyền sở hữu các texture nguồn đã không dùng, dựa trên reference của scene còn lại. Kiểm tra mốc wall cuối 599 và memory fade về 696; giữ ảnh hero RN cần thiết. Đảm bảo không dispose texture đang dùng bởi Canvas. Capture lifecycle `open → close → open → replay` để tìm điểm giữ ảnh không cần thiết.
- Đặt profile marker cho `scene prepare / mounted / first draw / end`, và chỉ cập nhật JS khi đổi pha. Những worklet đã clamp theo frame thường không cần dịch chuyển sau khi kết thúc. Nên đo trước khi bóc tiếp các lớp chữ mở hoặc logo đang ẩn.

**Dữ liệu năm.** [insights.tsx](../mobile/src/screens/insights.tsx) dòng 105–139 dựng danh sách tháng, `getMonthlyRecap` cho từng tháng và các tổng dẫn xuất. [getMonthlyRecap](../mobile/src/modules/insights/monthly-recap-model.ts) dòng 1266–1300 mặc định đọc history/activities rồi lọc theo tháng. Khi có lịch sử nhiều, lấy snapshot một lần, nhóm theo tháng, dùng chung snapshot giữa recap, energy và photo, kiểm tra cùng ngày local. Ở phiên sample, đã chọn sample thì thử tránh tính cả workout story cá nhân trong cùng tick mở modal. Nếu sau này có một phiên người dùng chuyển từ cá nhân sang sample, nạp loại còn lại khi họ chọn. Giữ dữ liệu nhất quán trong một lần phát để hết một lần cập nhật storage bắt đầu lại clock ngoài ý muốn.

**Time active / Energy / Places và annual cards.** `YearlyTimeScene` đã dùng progress vẽ path và `YearlyAnnualStoryCard` vẽ track có path. Giữ công thức và màu chart. Chỉ tối ưu nếu trace cho thấy nhiều Canvas trong đoạn Time rời màn và Energy xuất hiện, hoặc ảnh Peak Month decode đúng lúc. Tách track nền tĩnh nếu nó bị redraw vô ích, dùng ảnh theo kích thước đích, dừng phần canvas khi dấu qua mốc end. Với `AddedUp` trên nhánh Moments, gradient thay đổi trên 25 stop. Thử gộp công thức hoặc shader một tham số nếu renderer cho thấy cập nhật mảng stop thường xuyên là chi phí đáng kể, giữ nguyên vị trí quét màu qua chữ.

**Workout Chat / workout cards / Highlights.** `YearlyWorkoutChat` vốn gõ chữ bằng Skia và tính advance bằng `useMemo`. Đây là mẫu tốt cho Journal. `YearlyWorkoutStories` map toàn bộ thẻ, gồm hai SVG cơ thể bên trong Focus card. Giữ preview đang nhìn thấy, rồi cho nội dung nặng của thẻ focus sẵn khi sắp được giới thiệu, ưu tiên cache đường đi SVG và ảnh minh hoạ theo kích thước. Đo bốn thẻ cũng như 1–3 thẻ. Thử raster riêng nội dung tĩnh nếu nó tồn tại qua nhiều frame ở cùng scale, vẫn giữ text/vector khi phóng để không giảm độ nét. `YearlyRecapHighlights` chỉ chạy khi không có workout story. Nếu `EffortMeter` sửa `width` gây layout lặp, dùng clip cố định và `scaleX` neo trái hoặc `Skia Rect.width` trong canvas hẹp. Giữ tick, điểm chạm và toàn bộ đường vẽ.

**Journal và Milestones.** `PromptLine`, `JournalGallery` và reveal của headline thay đổi `width` trong [YearlyRecapJournal.tsx](../mobile/src/modules/insights/YearlyRecapJournal.tsx) dòng 93–133, 246–320, 377–389. Nếu trace chỉ ra Yoga/commit khi gõ, dùng đoạn clip Skia theo pixel hoặc vẽ text full-width kết hợp clip, giữ wrap, caret, advance và typography gốc. `YearlyRecapJournal` hiện mount Handoff và Cover cùng với panel (panel có thể được bỏ qua bằng `skipPanel`). Hãy tách chuẩn bị ảnh khỏi UI của bìa, mount Handoff/Cover vào đúng cửa sổ, giữ overlap khi bìa chuyển thành thẻ Milestone. Milestones đã tải từng card theo window 11 frame chuẩn bị. Giữ mô hình đó, ưu tiên cùng biến thể ảnh tại điểm chuyển và giữ nguyên z-index/touch. [Reanimated · Performance](https://docs.swmansion.com/react-native-reanimated/docs/guides/performance/)

**Coda Gallery / Badge / Wordmark.** Dải ngang map 21 tile, trong đó 19 là tile ảnh và 2 là tile chữ, nằm ngoài hero riêng. Chuẩn bị các tile sẽ sớm đi vào viewport theo khoảng travel của `codaGalleryTravel`. Giữ transform chung của ribbon và hiệu ứng pop riêng. `CodaBrand` có hai SVG clip path tạo chữ số chứa ảnh. Thử cache nội dung tĩnh **đã clip** của số theo `year + photo keys + size/DPR`, sau đó animate opacity/scale ngoài. Giữ clip `evenodd`, crop, ô trống giữa nét, màu mặt dưới và fade sang logo. Cửa sổ brand bắt đầu lúc gallery chưa hoàn toàn rời màn; tránh đưa upload 2 ảnh badge và mount 76 confetti vào frame đầu lúc ribbon vẫn cuộn. Cho confetti dùng cùng renderer ở mục 4.

**Flipbook dự phòng.** `YearlyFlipbookModal` có danh sách decoder ảnh riêng và full-screen Skia `<Blur blur={42}>`. Nếu `showIntro === false` và modal thật sự render nhánh này, nạp ảnh hiện tại và lân cận theo cửa sổ nhỏ, giữ ảnh tới khi frame kế sẵn để tránh nhảy về nền trống. Xác minh lối Android/iOS lúc modal ẩn trước khi quy chi phí preload cho trạng thái ẩn. Với nền 42 px, thử dựng texture ở 1/4 chiều rộng và chiều cao, blur theo tỷ lệ tương ứng, rồi upscale và giữ overlay `rgba(...,0.42)`. **Số pixel trung gian nhỏ hơn 16 lần** ở tỷ lệ 1/4 mỗi chiều trước khi tính các pass hoặc chi phí compositing. Đây là ước lượng workload, không phải mức tăng tốc đã đo. Ảnh trong thẻ squircle và text vẫn dùng ảnh nét. Kiểm tra fade/pause, wrap frame, ít hơn 4 ảnh và URI không giải mã được.

## Kế hoạch đo và duyệt hiệu ứng

1. **Baseline release và A/B.** Dùng cùng commit nền và một build release hoặc profileable. Giữ thiết bị, nguồn ảnh, trạng thái nguồn điện và nhịp màn hình cố định. Tắt overlay đo FPS và quay màn hình khi thu trace chính, sau đó quay riêng lượt duyệt hình. Thử mở lạnh, mở lại, replay và thoát giữa đoạn ảnh một cách độc lập. Mỗi kịch bản ít nhất 3 lượt và ghi rõ lượt đầu. Chạy sample và dữ liệu thật với 0 ảnh, ít ảnh và nhiều ảnh; thử portrait, landscape nếu app hỗ trợ và một máy Android chậm hơn. [React Native · Performance Overview](https://reactnative.dev/docs/performance.html)
2. **Đánh dấu từng đoạn.** Ghi mốc cả theo elapsed thực lẫn frame đã remap. Khi có thể, lấy Perfetto `android.surfaceflinger.frametimeline` cùng scheduling, RenderThread, GPU/memory và tải texture. Nhóm theo layer, process, frame token và nhãn cảnh. So sánh p50/p95/p99 tình trạng trễ, tỷ lệ jank theo deadline thực, thời điểm frame đầu và áp lực bộ nhớ. Kiểm tra `gfxinfo` như đối chiếu cho phần RN View, đặc biệt với modal, vì nó không đại diện đầy đủ cho Skia/surface riêng. [Perfetto · FrameTimeline](https://perfetto.dev/docs/data-sources/frametimeline) · [Android Developers · Slow rendering](https://developer.android.com/topic/performance/vitals/render)
3. **Tiêu chí duyệt hình đề xuất.** Dùng cùng dữ liệu, seed, viewport, font và ảnh. Xuất frame A/B quanh đầu/đỉnh/cuối từng hiệu ứng và ghép cạnh nhau. Coi mốc duyệt chính là cùng thứ tự ảnh, crop và lớp; không xuất hiện ảnh trống, nhảy sprite, đổi vùng trắng hoặc mất glyph. Với các chỉnh sửa cơ học, lấy sai lệch vị trí khoảng **1 px vật lý** trên điểm neo ổn định làm mục tiêu để rà. Bỏ qua khác biệt AA rất nhỏ ở mép nếu xem 1× và chậm 0,25× đều không thấy đổi nhịp. Chênh lệch thời điểm dự kiến tối đa **1 frame tham chiếu** chỉ là dung sai khi đối chiếu; mục tiêu khi triển khai vẫn là giữ nguyên các mốc hiện có. Duyệt riêng những vùng blur vì chỉ số pixel tổng thể dễ bỏ qua lỗi viền và crop.
4. **Cổng hiệu năng đề xuất.** Chỉ giữ PR tối ưu nếu cải thiện lặp lại được ở cửa sổ nhắm đến, ví dụ giảm **ít nhất 20% p95 phần thời gian vượt deadline hoặc giảm jank**, hay giảm đáng kể peak RSS, tuỳ nguyên nhân. Đây là mục tiêu thử nghiệm. Rà trường hợp mượt sẵn: không kéo dài thời gian mở, không tăng bộ nhớ do cache, không tăng nhiệt vì giữ thêm scene đang ẩn. Báo cáo rõ trường hợp cải thiện chỉ có trên Android.
5. **Chia PR theo phép đo.** A: renderer confetti, kèm lượt đối chứng với và không có bước chuẩn bị tunnel trong cùng cửa sổ. B: loader/cửa sổ ảnh và atlas slot ổn định. C: wall transform, bộ đếm và thử texture mờ cho tunnel theo commit riêng. D: Coda/Journal/nhánh flipbook nếu số đo hợp lý. Mỗi PR kèm frame A/B, peak memory và trace đúng cảnh để tách nguồn cải thiện. Giữ snapshot A/B trước khi sửa.

### Lệnh tái hiện kiểm thử logic

Từ `mobile`:

```powershell
npm test -- --runInBand --silent --testTimeout=30000 yearly-story-motion yearly-milestones yearly-workout-story
adb shell dumpsys gfxinfo com.fitlens framestats
```

Lấy `gfxinfo` sau từng cửa sổ ngắn. Tổng tích luỹ của cả app không thể quy cho riêng Yearly Recap. Với trace Perfetto, tải về máy và lọc process `com.fitlens`, rồi chia theo các marker của lượt chạy để tránh trộn animation, khung đọc tĩnh và thời gian thao tác bằng ADB.

### Cấu hình và truy vấn để đo lại

Chọn thời lượng đủ từ lúc mở đến wordmark. Tăng thời lượng hoặc nhấn Continue ngay khi checkpoint hiện để tránh lấy nhiều giây nghỉ. Khi mục tiêu chính là số frame, nên thu FrameTimeline và process stats trước. Thu scheduling và các nhóm `gfx/view` ở một lượt ngắn riêng cho cảnh có spike để giảm overhead và tránh đầy buffer.

```textproto
buffers { size_kb: 32768 fill_policy: DISCARD }
data_sources {
  config { name: "android.surfaceflinger.frametimeline" }
}
data_sources {
  config {
    name: "linux.process_stats"
    process_stats_config { scan_all_processes_on_start: true proc_stats_poll_ms: 1000 }
  }
}
duration_ms: 170000
```

Lưu nội dung thành `yearly.pbtxt`, đưa tệp lên máy rồi thu trace. Điều khiển Recap trong lúc thu.

```powershell
adb push yearly.pbtxt /data/local/tmp/yearly.pbtxt
adb shell perfetto --txt -c /data/local/tmp/yearly.pbtxt -o /data/misc/perfetto-traces/yearly.perfetto-trace
adb pull /data/misc/perfetto-traces/yearly.perfetto-trace
```

Trong Perfetto, lấy `layer_name` của modal ở lượt đang đo. ID layer thay đổi giữa các lượt. Lấy frame theo đúng layer và khoảng giữa các marker; loại bản ghi lặp theo `surface_frame_token` trước khi tính percentile. So sánh thêm `expected_frame_timeline_slice` để đọc thời hạn từng frame. Dòng `app_deadline_missed` tái tạo cách đếm dùng trong bảng phía trên.

```sql
SELECT
  f.layer_name,
  f.surface_frame_token,
  f.ts / 1e9 AS ts_s,
  f.dur / 1e6 AS duration_ms,
  f.jank_type,
  CASE WHEN f.jank_type LIKE '%App Deadline Missed%' THEN 1 ELSE 0 END AS app_deadline_missed
FROM actual_frame_timeline_slice AS f
JOIN process AS p USING (upid)
WHERE p.name = 'com.fitlens' AND f.dur >= 0
ORDER BY f.ts;
```
