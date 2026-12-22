# Thiết kế: Workout & Lịch tuần (phần của Hải)

> Nhánh: `feature/workout-schedule` · Hạn prototype: CN 15/11/2026 · Trạng thái: **bản nháp thiết kế, chưa code**.
> Phạm vi lấy từ bảng phân công trong `docs/PROJECT_STATE.md` (mục 7). Các tên hàm, key lưu trữ và schema dưới đây là **đề xuất**, cần chốt với Thông và Đức Huy.

## 1. Phạm vi

**Làm:** thư viện workout, trang Workouts, trang Workout details, lịch tuần (trang Plan), sinh draft từ hồ sơ.
**Không làm:** buổi tập đang diễn ra và lịch sử (Đức Huy), hồ sơ và vùng cần tránh (Thông), check-in và nhắc lịch (Tu), Home và dock (Đỗ Huy).
**Gỡ:** nút "Ask FitLens" khỏi Workout details (Chat đã bỏ khỏi phạm vi).

## 2. Màn hình và luồng

Các ảnh tham chiếu nằm trong `design/ui-snapshots/2026-10-28/` (số là ID snapshot).

```mermaid
flowchart TD
  W["Workouts (workouts.html)"] -->|chọn card| D["Workout details"]
  W -->|Tạo workout| B["Builder: tạo/sửa workout"]
  W -->|Xem tuần| P["Plan (plan.html)"]
  D -->|Sửa| B
  D -->|Bắt đầu| X["Active workout (Đức Huy)"]
  P -->|buổi đã lên lịch| D
  P -->|Tạo lịch gợi ý| G["Draft tuần"]
  G -->|Áp dụng| P
  B -->|Lưu| W
```

| Màn hình | Chức năng | Snapshot tham chiếu |
| :-- | :-- | :-- |
| Workouts | Routine mẫu, workout riêng, lịch sắp tới | 003, 082 |
| Workout details | Xem bài tập, bắt đầu, xem trước camera, **không còn "Ask FitLens"** | 004 |
| Builder | Tạo mới, thêm/sửa bài, đổi thứ tự, thư viện bài tập, lưu | 005, 070–073, 080–081 |
| Điều chỉnh workout | Đổi thời lượng, thiết bị, mức năng lượng, có xem trước | 074–079 |
| Plan | Lịch tuần trống, nhiều workout/ngày, chọn giờ, xung đột, thêm/đổi/xóa, kéo thả, sao chép tuần | 006, 083–090, 095 |
| Draft tuần | Chọn trọng tâm, ngày, thiết bị, xem draft rồi áp dụng | 091–094 |

## 3. Mô hình dữ liệu (đề xuất)

```ts
type Exercise = {
  id: string; name: string;
  muscles: string[];            // ví dụ ["chest","triceps"]
  equipment: string[];          // [] = không cần dụng cụ
  regions: string[];            // vùng cơ thể chịu tải, để đối chiếu avoid_tags
};

type WorkoutItem = { exerciseId: string; sets: number; reps?: number; seconds?: number };

type Workout = {
  id: string; title: string;
  source: "template" | "custom";    // template: chỉ đọc, sửa thì tạo bản sao custom
  items: WorkoutItem[];
  minutes: number;                  // ước lượng
  equipment: string[];              // gộp từ các bài
  level: "easy" | "medium" | "hard";
  updatedAt: string;                // ISO
};

type Session = {                    // một buổi trên lịch
  id: string; workoutId: string;
  date: string;                     // YYYY-MM-DD
  time?: string;                    // HH:mm, tùy chọn
  status: "planned" | "done" | "skipped";   // done do Đức Huy đặt khi hoàn tất
  light?: 1 | 2;                    // sau tuần nặng (1) / đau (2): chạy với ít hơn ngần ấy set (mục 5)
};

type WeekSchedule = { weekStart: string; sessions: Session[]; draft?: boolean };
```

Lưu ở localStorage, **một nơi duy nhất cho mỗi loại dữ liệu**: `fitlens_workouts` (workout custom) và `fitlens_sessions` (buổi trên lịch). Template là hằng số trong code, không lưu.

## 4. API module (xuất cho người khác)

File đề xuất: `prototype/workout-model.js` (thuần dữ liệu, không đụng DOM), gắn vào `window.FitLensWorkout`.

| Hàm | Mô tả | Ai dùng |
| :-- | :-- | :-- |
| `getWorkout(id)` | Trả về workout (template hoặc custom) | Đức Huy (màn tập), Đỗ Huy (Home) |
| `updateWorkout(id, patch)` | Sửa workout custom; với template thì tạo bản sao custom và trả về bản sao | Builder |
| `listWorkouts()` | Template + custom | Workouts |
| `createWorkout(data)`, `deleteWorkout(id)` | Tạo / xóa workout custom (xóa thì hỏi cách xử lý các buổi đang trỏ tới nó) | Builder |
| `getWeekSchedule(weekStart)` | Danh sách buổi trong tuần | Home, Tu (nhắc lịch), Thông (chỉ số) |
| `generateDraft(profile, weekStart, workouts, loadAdjust = 0)` | Sinh draft từ hồ sơ, không ghi lưu. Trả thêm `adjust` (mức điều chỉnh đã dùng) | Plan |
| `applyDraft(draft)` | Ghi draft thành lịch thật | Plan |
| `addSession`, `moveSession`, `removeSession`, `copyWeek` | Thao tác trên lịch | Plan |

**Phụ thuộc vào người khác**
- Thông: `getProfile()` cần trả `goal`, `level`, `daysPerWeek`, `minutes`, `equipment`, `avoidRegions`. Draft không được xếp bài chạm vùng tránh.
- Đức Huy: khi xong buổi, cập nhật `Session.status = "done"` qua một hàm chung (cần chốt: ai sở hữu `status`).
- Tu: đọc `getWeekSchedule()` để đặt nhắc, ghi `time` qua `moveSession`/`updateSession`.

## 5. Thuật toán sinh draft (chạy ở client)

Nối tiếp ý tưởng đã có trong `prototype/setup-plan-model.js` (`patterns` theo số ngày, `library` có `regions`, `equipment`, `goals`):

1. Chọn mẫu ngày theo `daysPerWeek` (2, 3, 4, 5), giãn cách để có ngày nghỉ.
2. Lọc workout: bỏ bài cần dụng cụ người dùng không có, bỏ bài chạm `avoidRegions`.
3. Xếp theo mục tiêu (habit, strength, muscle, endurance), xen kẽ nhóm cơ để không tập cùng nhóm hai ngày liền.
4. Cắt cho vừa `minutes`.
5. Trả draft `draft: true`. Người dùng xem rồi mới áp dụng.

**Điều chỉnh theo check-in tuần trước (`loadAdjust`, đã làm 20/11; #21 ngày 30/11):** Plan gọi `getNextWeekAdjustment(weekStart)` của Tu, truyền `loadAdjust` vào `generateDraft`, hiện một dòng "lý do + thay đổi" (`message` của Tu rồi tới câu của Plan, ví dụ "Last week felt very hard (average effort 10/10). Each workout this week has one set less."). Câu "thay đổi" mô tả đúng điều đã đổi trong tuần đó: buổi tính theo phút (đi bộ, cardio) ghi "a few minutes shorter"; tuần đau của người tập 2 buổi không ghi "one session fewer"; tuần `easy` chỉ ghi "a bit longer" khi tổng số phút thật sự tăng, nếu không thì không hiện gì.
- `avoidRegions` của tuần đó (vùng báo đau) được tick sẵn và khóa trong "Build my week", chỉ cho tuần đó; không ghi vào hồ sơ.
- Giá trị bị kẹp vào khoảng −0.3…+0.1; giá trị lạ coi như 0.
- **Tuần nặng (−0.1/−0.2) và tuần đau (−0.3): giữ nguyên cách chọn workout của tuần bình thường, giảm liều của từng buổi** (đổi ngày 22/12). Lý do: 8 template của kế hoạch đều dài 10-15 phút, nên "chọn workout ngắn hơn" hầu như không đổi được gì (đo trên 7.776 draft: tuần nặng giống hệt tuần thường ở 84,9% hồ sơ).
  - Mỗi buổi của tuần đó mang cờ `light`: `1` sau tuần nặng, `2` sau tuần đau. `applyDraft` đặt cờ theo `adjust.reason`, nên tuần do AI sắp xếp cũng được giảm liều.
  - Khi bắt đầu buổi tập, `lightenWorkout(workout, n)` tạo một **bản sao** nhẹ hơn (template không bị sửa): bớt tổng cộng `n` set, mỗi set lấy từ bài có `level` cao nhất (bằng nhau: bài nhiều set hơn; vẫn bằng: bài cuối), không bài nào dưới 1 set. Khối tính theo phút ("5 min") không có set để bớt nên giảm `n` phút, không dưới 1 phút. Reps và thời gian nghỉ giữ nguyên.
  - −0.1 và −0.2 cho cùng kết quả: với 6-7 set mỗi buổi, không có bước nào nhỏ hơn 1 set.
  - `copyWeek` **không** sao chép cờ `light`. Buổi người dùng tự thêm vào tuần đó không có cờ.
  - Đây là quy tắc chung, giống nhau cho mọi người, đo trên kế hoạch (thời gian và số set × level), không phải trên cơ thể; không phải lời khuyên y tế.
- Tuần có báo đau (−0.3) bớt thêm **1 buổi** (không dưới 2 buổi/tuần).
- Tuần `+0.1` (thấy nhẹ): ngân sách thời gian `minutes × (1 + loadAdjust)` và ưu tiên workout dài hơn. Không tự thêm set.
- Bộ lọc an toàn (vùng tránh, dụng cụ) chạy trước và **không bao giờ nới**.
- Draft trả `adjust = {loadAdjust, reason: 'pain'|'hard'|'easy'|null, minutes, daysPerWeek}`; màn xem trước hiện lý do cho người dùng. `adjust.minutes` là ngân sách thời gian theo check-in (`minutes × (1 + loadAdjust)`, tối thiểu 10); chỉ tuần `easy` dùng nó để chọn workout.
- Chưa dùng `suggestAdjustments` (gợi ý theo từng bài) của Tu: để tuần 2.

**Hồ sơ trong form "Build my week":** điền sẵn từ `getProfile()`. Mọi thay đổi chỉ áp dụng cho tuần đó, không ghi ngược vào hồ sơ. Vùng tránh có trong hồ sơ bị khóa (không bỏ tick được), chỉ thêm được vùng mới.

## 6. Việc cần làm (thứ tự đề xuất)

1. Chốt schema và API với Thông, Đức Huy, Tu (nhắn một lần, chốt trong ngày).
2. Viết `workout-model.js` + dữ liệu template + test thuần JS.
3. Nối Workouts và Workout details vào model; **gỡ "Ask FitLens"**.
4. Builder: tạo, sửa, xóa, đổi thứ tự.
5. Plan: xem tuần, thêm, đổi, xóa, kéo thả.
6. `generateDraft` + màn draft + `applyDraft`.
7. Sao chép tuần, xung đột giờ.
8. Rà lại với snapshot 003–095.

## 7. Câu hỏi mở

- `prototype/` trong repo chưa có `plan.html` và nhiều file mới. Cần bản mới nhất từ `D:\UI_Design` (máy hiện tại không có thư mục này), hoặc dựng lại từ snapshot.
- Ai sở hữu `Session.status` và lịch sử: Hải hay Đức Huy.
- Xóa workout đang được lên lịch: xóa luôn các buổi, hay giữ buổi và đánh dấu "workout đã xóa".
- Prototype dùng hằng số `routines` trong `workouts.js`; thay bằng model chung thì có làm hỏng trang của Đỗ Huy (Home) không.
