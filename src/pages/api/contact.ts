import type { APIRoute } from 'astro';

export const prerender = false; // This tells Astro to make this a dynamic server route

export const POST: APIRoute = async ({ request, locals }) => {
  try {
    const data = await request.formData();
    const type = data.get('type'); // 'contact' or 'newsletter'
    const email = data.get('email');
    
    // 1. Basic Validation
    if (!email || typeof email !== 'string') {
      return new Response(JSON.stringify({ error: 'Email is required' }), { status: 400 });
    }

    // Get environment variable (Works on Cloudflare)
    const env = (locals as typeof locals & {
      runtime?: { env?: Record<string, string | undefined> };
    }).runtime?.env;
    const resendApiKey = env?.RESEND_API_KEY || import.meta.env.RESEND_API_KEY;

    if (!resendApiKey) {
      return new Response(JSON.stringify({ error: 'Email service not configured' }), { status: 500 });
    }

    let emailBody = '';
    let subject = '';

    // 2. Prepare Email Content based on type
    if (type === 'contact') {
      const name = data.get('name');
      const message = data.get('message');
      subject = `New Contact Form Message from ${name}`;
      emailBody = `Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}`;
    } else if (type === 'newsletter') {
      subject = `New Newsletter Subscriber`;
      emailBody = `A new user has subscribed to the newsletter: ${email}`;
    } else {
      return new Response(JSON.stringify({ error: 'Invalid form type' }), { status: 400 });
    }

    // 3. Send via Resend API
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${resendApiKey}`
      },
      body: JSON.stringify({
        from: 'BillieArts <hello@billiearts.com>', // Must be your verified Resend domain
        to: ['williamokyere360@gmail.com'], // Where you want to receive the emails
        subject: subject,
        text: emailBody,
      })
    });

    if (res.ok) {
      return new Response(JSON.stringify({ success: true, message: 'Sent successfully' }), { status: 200 });
    } else {
      const errorData = await res.json();
      return new Response(JSON.stringify({ error: 'Failed to send', details: errorData }), { status: 500 });
    }
  } catch (error) {
    return new Response(JSON.stringify({ error: 'Internal Server Error' }), { status: 500 });
  }
};