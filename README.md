![Keni: Money tracked without the friction](./frontend/public/og-image.png)

# Keni

[Official website](https://keni.seria.moe) | [Hosted instance](https://app.keni.seria.moe)

Keni is a personal finance tracker built for people who want to record detailed transaction logs without spending much effort.
It uses AI to take various kind of input (text, image, PDF, voice, etc.) and extract context about the transaction, then categorizes them for easier lookup in the future.

Keni is built with privacy in mind. You can [self-host](docs/self-hosting.md) with Docker Compose for full data control, or try it out for free with the hosted instance.
For AI, Keni uses BYOK (bring your own key) and does not come with any cloud AI models. You can easily get free API keys from [Google Gemini](https://aistudio.google.com/) or [OpenRouter](https://openrouter.ai/). When self-hosting, you can also run local models with Ollama, LM Studio or vLLM, or connect any other OpenAI-compatible endpoint, so your transactions and receipts never leave hardware you control.

## Demo

<https://github.com/user-attachments/assets/28d2920a-3d04-40c7-b652-16b8c19a7fdb>

## Features

- **Ctrl+K to log anything**: Use the command bar to record income, spending, recurring bills, grouped expenses, or multiple transactions at once. With AI, Keni infers context, categorizes with high detail, and fills in the blanks.
- **Receipt & invoice scanning**: Upload a photo of a paper receipt or a PDF e-invoice. The AI reads the total, line items, merchant, and date, then records it for you.
- **Chat with your data**: Ask anything in plain language, like chatting with a personal finance advisor. Get real answers from your actual numbers.
- **Model agnostic**: Bring your own API key. Keni works with OpenAI, OpenRouter, Anthropic, and Google Gemini. Self-hosters can also use local models through any OpenAI-compatible server (Ollama, LM Studio, vLLM).
- **Multiple wallets**: Separate personal, business, travel, or shared expenses across wallets. Each wallet has its own currency, history, and analytics - perfect for people living across borders.
- **Categories & tags**: Organize expenses with categories and tags. The AI suggests both automatically based on context, reducing your input to near zero. Filter by either when reviewing your history.
- **MCP & API**: Connect Keni to your favorite AI agents via MCP, or integrate with third-party tools using your personal API key.
- **Budgets**: Set budgets by period, category, or wallet. Get a visual warning right on the dashboard when you are close to or exceeding your limit.
- **Dashboard analytics**: Monthly total, weekly pace, daily average, recent transactions, and a category breakdown chart.

## Self-Hosting

See [docs/self-hosting.md](docs/self-hosting.md) for setup, configuration and using local AI models.

## Android app

Keni has a native app that offers better integration with Android.

Download `keni.apk` from the [latest release](https://github.com/seriaati/keni/releases/latest).
