# Nâng cấp VFX, cảm giác thi đấu, AI và NPC trong Spike Girls

Mục tiêu là giúp người chơi dễ theo dõi bóng, cảm nhận rõ lực chạm và phối hợp với các cầu thủ AI thông minh hơn. NPC cần hòa hợp với tạo hình nhân vật và bố cục từng sân.

## Phạm vi

- Giữ pha bóng thường gọn và dễ theo dõi theo hướng The Spike. Dành phản hồi mạnh cho cú đập đúng nhịp (Perfect Spike) và kỹ năng đặc biệt.
- Cải thiện toàn diện cảm giác thi đấu theo hướng The Spike. Tinh chỉnh điều khiển, quán tính khi đổi hướng, lấy đà, bật nhảy, vật lý bóng và phản hồi va chạm. Đồng bộ camera, âm thanh và chuyển động với thời điểm chạm bóng.
- Đồng đội và đối thủ AI phối hợp theo vai trò, đọc tình huống và dùng động tác giả. AI ghi nhớ thói quen tấn công trong từng trận để điều chỉnh chiến thuật, đặt lại khi sang trận mới và thay đổi khả năng phán đoán theo độ khó.
- Đồng bộ toàn bộ NPC theo phong cách Lineless hoặc The Spike đang chọn. Trọng tài, huấn luyện viên, dự bị, nhân viên và khán giả gần sân có tạo hình rõ. Khán giả xa dùng ít chi tiết và chia sẻ tư thế để giữ hiệu năng.
- Đối chiếu ảnh mẫu riêng cho từng sân. Hinatazaka, Shirayuki, Midori và Kurogane có ban công. Akatsuki có hai khán đài, Kaze có khán đài lệch phải, Hoshizora có ba cụm, Aoba có bậc thềm và ghế sát sân.

## Lộ trình kỹ thuật đề xuất

Các thông số dưới đây là giá trị để thử và so sánh với bản hiện tại. Chỉ chốt sau khi đo và chơi thử. Dùng một tình huống xuyên suốt cả năm giai đoạn. Người chơi lấy đà, đập chéo đúng nhịp, đối thủ chắn bật lại, đồng đội cứu bóng và chuyền để tổ chức đợt tấn công tiếp theo.

### 1. Điều khiển, lấy đà và vật lý bóng

**Mục tiêu.** Người chơi cảm nhận được khác biệt giữa bật tại chỗ và chạy đà, có thể phanh để đỡ bóng và hiểu vì sao một cú đánh bị sớm hoặc muộn.

1. Ghi lại bản gốc với cùng nhân vật, chỉ số, hướng đánh và chuỗi nhập lệnh. Trong [engine.ts](../src/game/engine.ts), giữ bước mô phỏng 1/60 giây. Ghi thời điểm nhận lệnh, bật nhảy, đạt đỉnh, chạm bóng và tiếp đất theo bước mô phỏng.
2. Tách cấu hình thử nghiệm trong [config.ts](../src/game/config.ts). Thử từng biến riêng trước khi phối hợp.

| Hạng mục | Hiện tại | Phương án thử | Chỉ số cần đo |
|---|---|---|---|
| Gia tốc mặt sân | 3.600 px/s² | Tăng 5% khi khởi động, tăng lực phanh 8% khi đảo hướng | Thời gian đạt 90% tốc độ, quãng trượt |
| Nhớ lệnh nhảy trước tiếp đất | 140 ms | So với 120 ms | Số lần bỏ lệnh hoặc tự nhảy ngoài ý muốn |
| Cho phép nhảy sau khi rời mặt sân | 100 ms | Giữ làm mốc | Lệnh sát biên chỉ kích hoạt một lần |
| Trọng lực gần đỉnh | 0,60 lần trọng lực cơ bản | So với 0,55 và 0,65 | Độ cao, thời gian trên không, khoảng đánh thuận lợi |
| Lực cản bóng | 0,14/s | So với 0,13 và 0,15/s | Thời gian bay và điểm rơi khi cùng lực đánh |

3. Trong [jumpController.ts](../src/game/jumpController.ts), lấy vận tốc trước lúc bật để điều khiển đà ngang. Giữ giới hạn theo chỉ số, giảm khả năng đảo hướng đột ngột giữa không trung. Đồng bộ động tác khuỵu gối, vung tay và tiếp đất với chuyển trạng thái thực.
4. Trong [physics.ts](../src/game/physics.ts), kiểm tra quỹ đạo thường, bóng xoáy và cú đánh có đoạn bay thẳng riêng. Dùng cùng quy tắc trọng lực, lực cản và xoáy khi dự đoán. Phân biệt đánh sớm, đúng nhịp và muộn theo sai lệch thời điểm tiếp xúc. Giữ một nguồn kết quả cho sát thương chắn, tốc độ bóng và phản hồi hình ảnh.
5. Kiểm tra phím và cảm ứng ở 30, 60 và 120 FPS khi thiết bị hỗ trợ. Với cùng chuỗi lệnh theo bước mô phỏng, kết quả điểm số phải giống nhau và thời điểm chạm lệch tối đa một bước. Kiểm tra bóng sát lưới, biên, trần, chắn liên tiếp và tiếp đất khi đang giữ phím.

**Điều kiện chuyển bước.** Không phát sinh nhảy hai lần, xuyên lưới hoặc mất chạm bóng. Chọn cấu hình sau khi so sánh với bản gốc trên nhân vật nhanh, chậm và bật cao. Dùng cấu hình này cho các giai đoạn tiếp theo.

### 2. VFX, camera và âm thanh

**Mục tiêu.** Có thể theo dõi quả bóng ngay sau khi đổi hướng, kể cả lúc đập mạnh rồi bị chắn ngay.

Trong [engine.ts](../src/game/engine.ts), gom phản hồi theo từng lần chạm. Mỗi lần có mã riêng, loại chạm, vị trí, hướng bóng ra, tốc độ, chất lượng chạm và kỹ năng. Dùng kết quả đó cho [hiệu ứng](../src/game/effects.ts), [camera](../src/game/cameraController.ts) và [âm thanh](../src/game/audio.ts). Kiểm tra các nhánh khựng hình hiện có tới 80 ms khi đập mạnh và 85 ms khi phá chắn trước khi thay đổi.

| Pha bóng | Tín hiệu chính | Khựng hình thử nghiệm | Âm thanh và camera |
|---|---|---|---|
| Đỡ, chuyền hai | Cung sáng ngắn theo hướng bóng ra | 0 | Tiếng mềm, giữ camera ổn định |
| Đập thường | Vệt thuôn, tan sau 80–120 ms | 0–1 bước | Tiếng gọn, rung nhẹ theo hướng đánh |
| Perfect Spike | Chớp tại tay, vòng xung lực 120–180 ms | 2–3 bước | Âm trầm rõ, zoom tối đa 3% |
| Chắn thành công | Cắt vệt cũ, đổi hướng vệt mới | 1–2 bước | Tiếng chắn chắc, camera bám bóng bật |
| Phá chắn hoặc tuyệt kỹ | Một hiệu ứng đặc trưng, thu nhanh sau đỉnh | 3–4 bước | Hạ âm nền ngắn, trả camera về trước lần chạm kế |

- Chọn cường độ cao nhất khi nhiều tín hiệu cùng mô tả một lần chạm. Không cộng dồn thời gian khựng hoặc phát trùng âm. Khi bóng đổi hướng, hủy phần rung và vệt còn lại từ lần trước. Tiếp tục ghi nhận lệnh trong lúc khựng.
- Dùng [vfxLimits.ts](../src/game/vfxLimits.ts) để giới hạn theo chiều cao nhân vật. Ưu tiên bóng, tay và lưới. Chỉ giữ một nhãn kết quả gần pha bóng, đặt lệch quỹ đạo. Chế độ giảm chuyển động tắt rung, nghiêng và chớp toàn màn hình, giữ tín hiệu tại điểm chạm.
- Kiểm tra đập → chắn → cứu bóng từ hai phía, khi tắt âm thanh, ở chất lượng thấp và khi xem lại. So sánh kết quả mô phỏng khi bật hoặc tắt lớp hiệu ứng trang trí.

**Điều kiện chuyển bước.** Mỗi lần chạm chỉ phát một phản hồi chính. Người thử vẫn xác định được hướng bật bóng khi tắt âm và phân biệt cú thường với Perfect Spike khi giảm chuyển động.

### 3. AI chiến thuật và thích nghi

**Mục tiêu.** AI biết bọc lót, đổi chiến thuật sau nhiều pha tương tự và có thể bị đánh lừa bằng động tác giả.

1. Trong [ai.ts](../src/game/ai.ts), tạo một ảnh chụp trạng thái chung cho mỗi đội ở đầu bước mô phỏng, trước khi di chuyển từng cầu thủ. Theo dõi thời gian bật nhảy theo mã cầu thủ. Chấm điểm mọi ứng viên dựa trên đà chạy, vị trí, độ cao và thời gian tới điểm chạm. Không dùng phím chưa thực hiện hay nhiệm vụ nội bộ của đối thủ để đoán đòn.
2. Cập nhật dự đoán theo vật lý giai đoạn 1. So sánh thời gian bóng đến và thời gian hậu vệ có thể đến sau phản ứng, tăng tốc và phanh. Chọn điểm đánh từ các vùng trống, trừ rủi ro đánh ra ngoài hoặc gặp chắn. Bóng bước một xấu ưu tiên chuyền an toàn.
3. Giữ một người chịu trách nhiệm chạm bóng. Người thứ hai bọc lót bóng bật chắn, người còn lại sẵn sàng chuyền hoặc chạy đà. Chỉ chuyển quyền khi người chính mất khả năng tiếp cận hoặc đánh hụt. Khi người chơi đã vào đà, đồng đội ưu tiên hỗ trợ và tránh tranh bóng.
4. Ghi nhận một lần sau mỗi cú đánh thực tế, phân biệt bỏ nhỏ, đánh sâu và hướng đánh mà mô phỏng hỗ trợ. Khởi điểm thử là giảm trọng số lịch sử 15% sau mỗi đòn mới, bắt đầu điều chỉnh sau 3 mẫu, giới hạn dịch chuyển vị trí chờ ở 8% chiều rộng nửa sân. Xóa lịch sử khi bắt đầu trận mới, không học thêm từ replay.
5. Dễ ưu tiên an toàn và ít đổi chiến thuật. Thường điều chỉnh sau khi thấy xu hướng lặp lại. Khó cân nhắc động tác giả và phối hợp chắn với hàng sau. Giữ giới hạn tốc độ và độ trễ theo hồ sơ hiện có. Theo dõi riêng AI đồng đội để thay đổi độ khó đối thủ không làm đồng đội yếu đi.

**Kiểm chứng.** Dùng cùng chuỗi ngẫu nhiên để so sánh các tình huống đổi thứ tự cầu thủ, nhảy giả, đập sâu liên tục rồi bỏ nhỏ, cứu bóng hụt và bóng chạm thứ ba. Đổi thứ tự danh sách không được làm thay đổi mục tiêu khi có một lựa chọn tốt nhất. AI phải dịch vị trí khi thói quen lặp lại, để hở khoảng trống có thể khai thác và trở về trạng thái ban đầu ở trận mới.

### 4. NPC và bố cục 14 sân

**Mục tiêu.** NPC gần sân cùng phong cách với cầu thủ, khán giả ở đúng tầng và không che đường bóng.

Truyền mã sân, phong cách, màu đội, mức đồ họa và trạng thái trận từ [courtRenderer.ts](../src/game/courtRenderer.ts) sang [venue.ts](../src/game/venue.ts). Thay các hàng tọa độ dùng chung bằng cấu hình từng sân gồm vùng ghế, điểm đặt chân, tỷ lệ, lớp vẽ, vùng cấm và phần khán giả đã có trong nền. Quy đổi từ ảnh mẫu 1600 × 900 qua cùng phép biến đổi với nền sân.

| Sân | Cách kiểm tra vị trí |
|---|---|
| [Hinatazaka](../public/assets/map-preview/hinatazaka.png), [Shirayuki](../public/assets/map-preview/shirayuki.png), [Midori](../public/assets/map-preview/midori.png), [Kurogane](../public/assets/map-preview/kurogane.png) | Đặt từng hàng sau lan can ban công, căn riêng độ cao từng sân |
| [Akatsuki](../public/assets/map-preview/akatsuki.png) | Hai khán đài hai bên, giữ khoảng giữa |
| [Kaze](../public/assets/map-preview/kaze.png) | Giữ cụm lệch phải, tránh tự đối xứng |
| [Hoshizora](../public/assets/map-preview/hoshizora.png) | Ba cụm độc lập, để trống lối đi |
| [Aoba](../public/assets/map-preview/aoba.png) | Tách người trên bậc thềm và hàng ghế sát sân |
| gym_morning, gym_sunset, night_court, regional_arena, championship_hall, sunny_arena | Chưa có ảnh tương ứng trong thư mục mẫu. Đề xuất căn theo kiến trúc hiện tại của từng sân và lưu ảnh đối chiếu khi triển khai |

- **Sát sân.** Trọng tài chính, trọng tài biên, HLV, dự bị, người nhặt bóng và báo chí có trang phục, đạo cụ và tư thế theo vai trò. Canh chân theo sàn hoặc bục. Xếp dự bị theo đội và ghế thực tế.
- **Khán giả gần.** Đổi tóc, màu áo và nhịp vỗ tay theo từng nhóm. Hướng nhìn theo pha bóng, phản ứng khi cứu bóng, ghi điểm và kết thúc trận.
- **Khán giả xa.** Tái sử dụng hình theo phong cách, màu đội, tư thế và mức chi tiết. Giảm tần suất đổi tư thế trước khi giảm số người. Giữ sân tập vắng khán giả. Khi đổi phong cách, không để hình cũ còn trong bộ nhớ đệm đang dùng.

**Kiểm chứng.** Chụp 14 sân × 2 phong cách ở góc rộng và lúc camera bám biên. So sánh 8 sân CLB với ảnh mẫu. Kiểm tra người ngồi đúng ghế, chân chạm sàn, không chồng người, không tràn sân và không che bóng. Thử đổi phong cách giữa trận, replay, tập luyện và chất lượng thấp.

### 5. Kiểm thử tích hợp và cân bằng

| Nhóm | Phép thử | Tiêu chí đề xuất |
|---|---|---|
| Điều khiển | Chơi lại chuỗi nhập lệnh ở các tốc độ hiển thị | Không mất lệnh, không kích hoạt đôi, cùng kết quả pha bóng |
| VFX | Đập, chắn, cứu liên tiếp ở hai hướng | Không dư vệt, rung hoặc tiếng từ lần chạm trước |
| AI | 100 pha bóng mỗi độ khó với cùng bộ tình huống trước và sau | Thống kê tranh bóng, cứu hụt, lỗi tự đánh hỏng, độ dài pha bóng và tỷ lệ thắng. Xem lại nếu độ khó đảo chiều hoặc lỗi phối hợp tăng |
| NPC | 28 tổ hợp sân và phong cách, mỗi tổ hợp hai góc camera | Đủ 56 ảnh đối chiếu, kiểm tra riêng lớp nền đã có người |
| Hiệu năng | Đo 3 lượt, mỗi lượt 60 giây sau khi tải xong trên cùng thiết bị và độ phân giải | Mục tiêu 60 FPS trên máy thử chính. So sánh thời gian khung hình ở phân vị 95 với bản gốc, điều tra nếu tăng trên 10% |

Chạy kiểm tra TypeScript bằng `npm run lint`, đóng gói bằng `npm run build`. Chạy các bài kiểm thử Node với `tsx` gồm [bật nhảy](../src/game/jumpController.test.ts), [camera](../src/game/cameraController.test.ts), [hiệu ứng kỹ năng](../src/game/skillVfxAndRig.test.ts), [AI phối hợp](../src/game/aiIntelligenceFix.test.ts), [AI nâng cao](../src/game/aiUpgrade.test.ts) và [chiến thuật](../src/game/tacticalAiAndModes.test.ts). Bổ sung kiểm thử các tình huống mới và ghi riêng lỗi đã có từ bản gốc.

**Bàn giao.** Kèm bảng thông số trước và sau, kết quả kiểm thử, ảnh đối chiếu NPC, đoạn ghi hình cùng pha bóng ở hai phong cách và danh sách hạn chế còn lại. Các bước này thuộc giai đoạn triển khai sau khi kế hoạch được duyệt.
