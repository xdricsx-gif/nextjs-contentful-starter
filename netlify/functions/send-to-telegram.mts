import type { Context, Config } from "@netlify/functions";

// ==================== TELEGRAM BOT CONFIGURATION ====================
// To connect this to your Telegram bot:
// 1. Create a bot via @BotFather in Telegram (send /newbot command)
// 2. Copy the bot token you receive
// 3. Start a chat with your bot and send any message
// 4. Get your chat ID by visiting: https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getUpdates
// 5. Set these environment variables in Netlify (Site settings > Environment variables):
//    - TELEGRAM_BOT_TOKEN: Your bot token from BotFather
//    - TELEGRAM_CHAT_ID: Your chat ID from step 4
// ==================== END CONFIGURATION ====================

interface OrderData {
  firstName: string;
  lastName: string;
  phone: string;
  city: string;
  novaPoshtaBranch: string;
  weight: string;
}

export default async (req: Request, context: Context) => {
  // Only allow POST requests
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const data: OrderData = await req.json();

    // Validate required fields
    const requiredFields = ["firstName", "lastName", "phone", "city", "novaPoshtaBranch", "weight"];
    for (const field of requiredFields) {
      if (!data[field as keyof OrderData]) {
        return new Response(
          JSON.stringify({ error: `Missing required field: ${field}` }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }
    }

    // Get Telegram credentials from environment variables
    const botToken = Netlify.env.get("TELEGRAM_BOT_TOKEN");
    const chatId = Netlify.env.get("TELEGRAM_CHAT_ID");

    if (!botToken || !chatId) {
      console.error("Missing Telegram configuration");
      return new Response(
        JSON.stringify({ error: "Server configuration error" }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    // Format the message for Telegram
    const weightLabel = data.weight === "1000" ? "1 кг" : `${data.weight} грам`;
    const message = `🛒 *Нове замовлення!*

👤 *Клієнт:*
• Ім'я: ${escapeMarkdown(data.firstName)}
• Прізвище: ${escapeMarkdown(data.lastName)}
• Телефон: ${escapeMarkdown(data.phone)}

📦 *Деталі замовлення:*
• Кількість: ${weightLabel}

🚚 *Доставка (Нова Пошта):*
• Місто: ${escapeMarkdown(data.city)}
• Відділення №: ${escapeMarkdown(data.novaPoshtaBranch)}

📅 *Дата:* ${new Date().toLocaleString("uk-UA", { timeZone: "Europe/Kyiv" })}`;

    // Send message to Telegram
    const telegramUrl = `https://api.telegram.org/bot${botToken}/sendMessage`;
    const telegramResponse = await fetch(telegramUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: "Markdown",
      }),
    });

    if (!telegramResponse.ok) {
      const errorData = await telegramResponse.json();
      console.error("Telegram API error:", errorData);
      return new Response(
        JSON.stringify({ error: "Failed to send notification" }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ success: true, message: "Order submitted successfully" }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error processing order:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

// Helper function to escape special characters for Telegram Markdown
function escapeMarkdown(text: string): string {
  return text.replace(/[_*[\]()~`>#+=|{}.!-]/g, "\\$&");
}

export const config: Config = {
  path: "/api/send-to-telegram",
};
