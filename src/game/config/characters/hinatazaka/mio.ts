import type { CharacterKitConfig } from '../types.ts';

// Data-driven Characteristic kit for Mio (S, A, 162 cm — Hinatazaka High).
export const MIO_KIT: CharacterKitConfig = {
  characterId: 'mio',
  displayName: 'Mio',
  role: 'S',
  rarity: 'A',
  heightCm: 162,
  spikeStyle: 'standard',
  characteristics: [
    {
      id: 'mio_blue_tempo',
      name: 'Blue Tempo',
      primitive: 'quick_set_bonus',
      category: 'trigger',
      summary: 'Chuyền Quick/Fast cấp buff tốc công 3.4s và giảm 20% tiêu hao STA cú đập cho đồng đội.',
      description:
        'Đường chuyền nhịp xanh lam chính xác giúp tay đập vào đà nhẹ nhàng, tiết kiệm thể lực và mở rộng khung căn nhịp Perfect.',
      triggers: ['onTouchRegistered'],
      params: {
        teammateBuffDurationSec: 3.4,
        teammateSpikeStaminaMult: 0.8,
        timingWindowMult: 1.16,
      },
      visualHints: {
        primaryColor: '#4DA6FF',
        secondaryColor: '#A6F4FF',
        calloutText: 'BLUE TEMPO!',
      },
    },
    {
      id: 'mio_calculated_dump',
      name: 'Calculated Dump',
      primitive: 'setter_dump_gap',
      category: 'trigger',
      summary: 'Chạm 2 tự đẩy bóng sang khoảng trống khi hàng chắn đối thủ hở > 145 px.',
      description:
        'Mio quan sát vị trí phụ công đối phương; nếu lưới để lộ khoảng trống đủ lớn, cô thực hiện cú đẩy bóng hai tốc độ cao.',
      triggers: ['onSpikeContact'],
      params: {
        dumpSpeedMult: 1.16,
        minBlockerGapPx: 145,
      },
    },
    {
      id: 'mio_tempo_stabilizer',
      name: 'Tempo Stabilizer (Steady Rhythm)',
      primitive: 'far_stable_toss',
      category: 'passive',
      summary: 'Chuyền từ xa vạch 3m giữ ổn định, nới +14% nhịp và giảm 40% tích tụ Careless cho đồng đội.',
      description:
        'Ổn định quỹ đạo ngay cả khi bước một bật ra sát biên, giữ nhịp thi đấu đều đặn để đồng đội không bị chủ quan.',
      params: {
        farTossStabilityMult: 1.14,
        teammateCarelessGainMult: 0.6,
      },
    },
  ],
  conditionProfile: {
    engagedSensitivity: 1.0,
    workedUpSensitivity: 0.9,
    carelessSensitivity: 0.78,
    discouragedSensitivity: 0.82,
    startingState: 'normal',
    momentumDecayPerRally: 0.1,
  },
  breakthroughs: [
    {
      level: 1,
      statCapBonus: 2,
      characteristicBonusSummary: 'Giảm tiêu hao STA cú đập đồng đội xuống còn 76%.',
      paramOverrides: { teammateSpikeStaminaMult: 0.76 },
    },
    {
      level: 2,
      statCapBonus: 4,
      characteristicBonusSummary: 'Tempo Stabilizer tăng ổn định chuyền xa lên 1.18x.',
      paramOverrides: { farTossStabilityMult: 1.18 },
    },
    {
      level: 3,
      statCapBonus: 6,
      characteristicBonusSummary: 'Calculated Dump tăng tốc độ đẩy bóng hai lên 1.2x.',
      paramOverrides: { dumpSpeedMult: 1.2 },
    },
    {
      level: 4,
      statCapBonus: 8,
      characteristicBonusSummary: 'Blue Tempo duy trì buff đồng đội tới 4.0 giây.',
      paramOverrides: { teammateBuffDurationSec: 4.0 },
    },
    {
      level: 5,
      statCapBonus: 10,
      characteristicBonusSummary: 'Nhạc trưởng toàn diện: giảm 28% STA cú đập cho đồng đội.',
      paramOverrides: { teammateSpikeStaminaMult: 0.72, timingWindowMult: 1.22 },
    },
  ],
  aiHints: {
    preferredAttackTypes: ['tip', 'quick'],
    setStyleBias: { quick: 0.48, fast: 0.32, open: 0.14, pipe: 0.06 },
    prefersQuickSet: true,
    dumpOnGap: true,
    blockEvasionBias: 0.6,
    aggressionBias: 0.55,
    receiveRiskTolerance: 0.65,
  },
};
