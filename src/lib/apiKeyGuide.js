// 1.13：内置公共 API 体验通道关闭后，给用户一套完整的「自己申请 API Key」教学。
// 每个服务商给出官方入口、分步操作与计费/安全提醒；文案保持可操作、不夸大免费额度。
export const API_KEY_GUIDES = {
  deepseek: {
    id: 'deepseek',
    name: 'DeepSeek',
    recommended: true,
    summary: '推荐：deepseek-flash 中文讲解与数学推理好、价格低，适合错题本日常使用。',
    url: 'https://platform.deepseek.com/api_keys',
    linkLabel: '打开 DeepSeek 开放平台',
    steps: [
      '打开 DeepSeek 开放平台，用手机号或邮箱注册并登录。',
      '在左侧菜单进入「API keys」，点击「创建 API key」，名称可以填「拾遗错题本」。',
      '创建后立刻复制完整 Key（以 sk- 开头）。它通常只完整显示一次，离开页面前请先粘贴保存。',
      '在「充值 / 用量」页面确认账号有可用余额：DeepSeek API 按量计费，余额不足时调用会失败（新用户赠送额度以平台实际页面为准）。',
      '回到这里粘贴 Key，点「测试连接」；显示连接正常后保存设置（首次引导页点「完成并启用 AI」）。',
    ],
    tips: [
      '模型建议保持 deepseek-flash，思考强度默认「关闭」最省 token；需要深度分析时再切到「低」。',
      'API Key 等同于账号密码：不要发给别人、不要截图公开，也不要提交到 GitHub 等公开仓库。',
      '如果提示 401 或余额不足：先检查 Key 是否复制完整、账户余额是否到账，或该 Key 是否已在平台被删除。',
    ],
  },
  zhipu: {
    id: 'zhipu',
    name: '智谱 GLM',
    summary: '可使用 glm-4-flash 等文本模型，或切到 AI 视觉模型用 glm-4v-flash 识图；部分模型有免费额度，以平台为准。',
    url: 'https://open.bigmodel.cn/usercenter/apikeys',
    linkLabel: '打开智谱开放平台',
    steps: [
      '打开智谱开放平台，注册并登录（按平台要求完成实名认证）。',
      '进入「API 密钥」/「我的 Key」页面，点击创建新的 API Key。',
      '复制生成的 Key（通常形如「id.secret」），在模型广场或费用页面确认所选模型有可用额度。',
      '回到这里粘贴 Key；如果用于识图，先在「识图引擎」切到 AI 视觉模型，再填到「识图 API Key」，点「测试识图」。',
    ],
    tips: [
      '主模型 glm-4-flash 与视觉模型 glm-4v-flash 是不同模型，按用途分别选择。',
      '免费模型/额度可能调整，以智谱控制台当前说明为准。',
      'API Key 只保存在本机，不要分享或提交到公开仓库。',
    ],
  },
  qwen: {
    id: 'qwen',
    name: '通义千问',
    summary: '阿里云百炼提供 qwen-plus 与 qwen-vl-plus 等模型，首次使用需要在控制台开通服务。',
    url: 'https://bailian.console.aliyun.com/',
    linkLabel: '打开阿里云百炼',
    steps: [
      '打开阿里云百炼控制台并登录阿里云账号；首次使用按页面提示开通百炼服务。',
      '在「API-KEY」管理页面点击创建，复制生成的 API Key。',
      '回到这里选择「通义千问」并粘贴 Key，确认账号有可用额度（新用户免费额度以控制台实际为准）。',
      '点「测试连接」确认模型可用后保存设置。',
    ],
    tips: [
      '主模型默认 qwen-plus，视觉识图可改用 qwen-vl-plus。',
      '需要确认百炼服务与对应模型已开通，否则可能提示无权限或模型不存在。',
      'API Key 只保存在本机，不要分享或提交到公开仓库。',
    ],
  },
  moonshot: {
    id: 'moonshot',
    name: 'Moonshot / Kimi',
    summary: 'Moonshot 开放平台提供 Kimi 系列模型，按量计费，需要先确认账户余额。',
    url: 'https://platform.moonshot.cn/console/api-keys',
    linkLabel: '打开 Moonshot 开放平台',
    steps: [
      '打开 Moonshot 开放平台，注册并登录。',
      '进入「API Key 管理」页面，点击新建并复制生成的 Key。',
      '确认账号已充值或有可用额度（按量计费，以平台页面为准）。',
      '回到这里粘贴 Key，点「测试连接」。',
    ],
    tips: [
      '不同模型价格不同，按需选择并留意余额。',
      'API Key 只保存在本机，不要分享或提交到公开仓库。',
    ],
  },
  openai: {
    id: 'openai',
    name: 'OpenAI',
    summary: '适合已有 OpenAI 账号并能访问其接口的网络环境；需要绑定支付方式。',
    url: 'https://platform.openai.com/api-keys',
    linkLabel: '打开 OpenAI Platform',
    steps: [
      '确认当前网络环境可以访问 OpenAI Platform，并准备好可用的支付方式。',
      '登录 platform.openai.com，进入 API keys 页面，点击 Create new secret key。',
      '立即复制生成的 Key（只完整显示一次），并在 Billing 页面确认已充值或绑定支付方式。',
      '回到这里粘贴 Key，点「测试连接」。',
    ],
    tips: [
      '国内网络可能无法直连，可以考虑 DeepSeek、智谱、通义千问等国内服务商。',
      'API Key 只保存在本机，不要分享或提交到公开仓库。',
    ],
  },
  custom: {
    id: 'custom',
    name: '自定义 / 本地模型',
    summary: '兼容 OpenAI Chat Completions 协议的服务都可以接入；本地 Ollama 通常不需要真实付费 Key。',
    url: 'https://ollama.com/',
    linkLabel: '了解 Ollama 本地模型',
    steps: [
      '准备一个兼容 OpenAI 协议的服务地址，例如本地 Ollama 的 http://localhost:11434/v1。',
      '在「API Base URL」填完整地址（通常以 /v1 结尾），在「模型名称」填实际模型名。',
      '如果服务需要鉴权，填入对应 API Key；本地 Ollama 通常不校验 Key，可填任意占位（如 local）让「启用 AI」检查通过。',
      '点「测试连接」确认能返回内容后保存设置。',
    ],
    tips: [
      '本地模型的速度与效果取决于电脑配置；本应用不附带模型权重，也不负责下载本地模型。',
      '不要用本地模型识别需要联网的官方接口；地址和模型名要与你的服务一致。',
    ],
  },
};

export const API_KEY_GUIDE_PROVIDER_IDS = Object.keys(API_KEY_GUIDES);

export function apiKeyGuideFor(providerId) {
  return API_KEY_GUIDES[providerId] || API_KEY_GUIDES.deepseek;
}
