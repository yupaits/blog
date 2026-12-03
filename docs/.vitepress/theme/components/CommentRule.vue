<template>
  <details class="comment-rule" open>
    <summary>评论区留言准则</summary>
    <div class="rule-list">
      <p>1. 本评论区禁止传播封建迷信、吸烟酗酒、低俗色情、赌博诈骗等任何违法违规内容。</p>
      <p>2. 当他人以不正当方式诱导打赏、私下交易，请谨慎判断，以防人身财产损失。</p>
      <p>3. 请勿轻信各类招聘征婚、代练代抽、私下交易、购买礼包码、游戏币等广告信息，谨防网络诈骗。</p>
    </div>
  </details>
</template>

<style>
.comment-rule {
  margin-top: 40px;
  padding: 12px 20px;
  border: 1px solid var(--vp-c-divider);
  border-radius: var(--blog-radius-card, 12px);
  background-color: var(--vp-c-bg-soft);
  color: var(--vp-c-text-2);
  font-size: 13px;
  line-height: 1.8;
}

.comment-rule summary {
  cursor: pointer;
  font-size: 14px;
  font-weight: 600;
  color: var(--vp-c-text-1);
}

.comment-rule summary::marker {
  color: var(--vp-c-brand-1);
}

.rule-list {
  margin-top: 8px;
}

.comment-rule p {
  margin: 2px 0;
}

@media (max-width: 639px) {
  .comment-rule {
    padding: 10px 16px;
  }
}
</style>
