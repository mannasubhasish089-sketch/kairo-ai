import emailjs from '@emailjs/browser';

export async function sendContactEmail({ name, email, subject, message }) {
  const serviceId = import.meta.env.VITE_EMAILJS_SERVICE_ID?.trim();
  const templateId = import.meta.env.VITE_EMAILJS_TEMPLATE_ID?.trim();
  const publicKey = import.meta.env.VITE_EMAILJS_PUBLIC_KEY?.trim();

  if (!serviceId || !templateId || !publicKey) {
    throw new Error('EmailJS configuration is missing.');
  }

  const cleanName = name.trim();
  const cleanEmail = email.trim();
  const cleanSubject = subject.trim();
  const cleanMessage = message.trim();

  // Include standard EmailJS template variable aliases so any template layout resolves cleanly.
  const templateParams = {
    name: cleanName,
    from_name: cleanName,
    user_name: cleanName,
    email: cleanEmail,
    from_email: cleanEmail,
    user_email: cleanEmail,
    reply_to: cleanEmail,
    title: cleanSubject,
    subject: cleanSubject,
    message: cleanMessage,
    time: new Date().toLocaleString(),
  };

  return emailjs.send(serviceId, templateId, templateParams, { publicKey });
}
