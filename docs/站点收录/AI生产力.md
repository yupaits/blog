---
watermark: hidden
---

<script setup>
import {data} from './data/AI生产力.data.js'
</script>

可用于本地环境的大语言模型或AI相关应用。

| 名称                                                                                                         | 说明                                                              | Windows | Linux | macOS | Docker |
|--------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------|:-------:|:-----:|:-----:|:------:|
| <LinkButton :link="{href: 'https://www.deepseek.com/harness/', target: '_blank'}" value="DeepSeek Harness"/> | 无论处理日常工作、编写代码，还是构建自己的 Harness，都可以从这里开始 |    ✔    |   ✔   |   ✔   |        |
| <LinkButton :link="{href: 'https://llama.app/', target: '_blank'}" value="Llama"/>                           | Your AI. On your computer.                                        |    ✔    |   ✔   |   ✔   |   ✔    |
| <LinkButton :link="{href: 'https://lmstudio.ai/', target: '_blank'}" value="LM Studio"/>                     | Your Agent for Work and Code                                      |    ✔    |   ✔   |   ✔   |        |

<LinkCardGroup external :data="data" />
