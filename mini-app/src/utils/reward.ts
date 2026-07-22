export interface RewardInfo {
  points: number
}

export function showRewardToast(reward?: { points?: number }) {
  if (!reward) return

  const { points } = reward

  if (points && points > 0) {
    uni.showToast({
      title: `绿叶积分 +${points}`,
      icon: 'none',
      duration: 1500,
    })
  } else if (points && points < 0) {
    uni.showToast({
      title: `绿叶积分 ${points}`,
      icon: 'none',
      duration: 1500,
    })
  }
}
