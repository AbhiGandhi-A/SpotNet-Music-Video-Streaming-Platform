import nodemailer from 'nodemailer';

const WELCOME_HTML = `
<html>
<body>
  <div style="font-family: Arial, sans-serif; line-height: 1.5; padding: 20px; background-color: #f4f4f4; border: 1px solid #ddd; border-radius: 10px;">
    <h2 style="color: #2b5f97;">Welcome to SpotNet!</h2>
    <p>Thank you for joining SpotNet. Your 7-day free trial has begun!</p>
    <p>Explore our vast collection of movies and songs. Enjoy unlimited streaming and downloads during your trial period.</p>
    <p>If you have any questions, feel free to contact us at support@spotnet.com.</p>
  </div>
</body>
</html>
`;

export async function sendWelcomeEmail(recipient) {
  const sender = process.env.SENDER_EMAIL;
  const password = process.env.SENDER_PASSWORD;
  if (!sender || !password || !recipient) return;

  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user: sender, pass: password },
  });
  await transporter.sendMail({
    from: sender,
    to: recipient,
    subject: 'Welcome to SpotNet - Your Free Trial is Active!',
    html: WELCOME_HTML,
  });
}
