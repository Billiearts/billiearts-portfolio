import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';

export const prerender = false;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

export const POST: APIRoute = async ({ request }) => {
  try {
    // 0. Content-Type guard
    const contentType = request.headers.get('content-type') ?? '';
    if (!contentType.includes('application/x-www-form-urlencoded') &&
        !contentType.includes('multipart/form-data')) {
      return json({ error: 'Expected form data' }, 415);
    }

    const data = await request.formData();
    const type = data.get('type');
    const email = data.get('email');

    // 1. Validation
    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return json({ error: 'A valid email is required' }, 400);
    }

    // 2. Env resolution (using the new Astro Cloudflare method)
    const resendApiKey = env.RESEND_API_KEY;
    const toEmail = env.CONTACT_TO_EMAIL || 'williamokyere360@gmail.com';

    if (!resendApiKey) {
      console.error('RESEND_API_KEY is not configured');
      return json({ error: 'Email service not configured' }, 500);
    }

    // 3. Build message
    let subject: string;
    let emailBody: string;

    if (type === 'contact') {
      const name = data.get('name');
      const message = data.get('message');
      if (typeof name !== 'string' || !name.trim()) {
        return json({ error: 'Name is required' }, 400);
      }
      if (typeof message !== 'string' || !message.trim()) {
        return json({ error: 'Message is required' }, 400);
      }
      subject = `New Contact Form Message from ${name}`;
      emailBody = `Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}`;
    } else if (type === 'newsletter') {
      subject = 'New Newsletter Subscriber';
      emailBody = `A new user has subscribed to the newsletter: ${email}`;
    } else {
      return json({ error: 'Invalid form type' }, 400);
    }

    // 4. Send via Resend
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${resendApiKey}`,
      },
      body: JSON.stringify({
        from: 'BillieArts <hello@billiearts.com>', // must be a verified Resend domain
        to: [toEmail],
        subject,
        text: emailBody,
      }),
    });

    if (!res.ok) {
      const details = await res.json().catch(() => ({}));
      console.error('Resend error:', res.status, details);
      return json({ error: 'Failed to send', details }, 502);
    }

    return json({ success: true, message: 'Sent successfully' });
  } catch (error) {
    console.error('Contact form error:', error);
    return json({ error: 'Internal Server Error' }, 500);
  }
};
