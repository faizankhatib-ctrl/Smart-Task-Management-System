/**
 * Sends transactional emails via Nodemailer SMTP when EMAIL_HOST, EMAIL_USER,
 * and EMAIL_PASS are configured. Falls back cleanly without crashing when unconfigured.
 */
const sendEmail = async ({ to, subject, text, html }) => {
  const host = process.env.EMAIL_HOST;
  const port = Number(process.env.EMAIL_PORT) || 587;
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASS;
  const from = process.env.EMAIL_FROM || user || 'noreply@taskflow.app';

  if (!host || !user || !pass) {
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[TaskFlow Email Fallback] To: ${to} | Subject: ${subject}`);
    }
    return {
      delivered: false,
      mode: 'fallback',
      reason: 'SMTP credentials not configured',
    };
  }

  try {
    const { default: nodemailer } = await import('nodemailer');
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });

    await transporter.sendMail({
      from,
      to,
      subject,
      text,
      html: html || text,
    });

    return {
      delivered: true,
      mode: 'smtp',
    };
  } catch (error) {
    console.error('SMTP email delivery failed:', error.message);
    return {
      delivered: false,
      mode: 'error',
      reason: error.message,
    };
  }
};

export default sendEmail;
