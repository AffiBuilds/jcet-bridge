/**
 * WhatsApp Business API Service
 *
 * Dispatches automated alerts to students (and parents):
 * - Critical Attendance Warning: Triggered when a student's attendance drops below 75%.
 * - Urgent Exam & Timetable Announcements: Sent whenever an urgent notice is posted.
 * - 24-Hour Assignment Submission Reminders.
 *
 * Uses the Meta WhatsApp Business Cloud API / Twilio API standards.
 */

import dotenv from 'dotenv';

dotenv.config();

export interface WhatsAppNotificationPayload {
  toPhoneNumber: string; // e.g. "+919876543210"
  studentName: string;
  messageType: 'attendance_warning' | 'urgent_announcement' | 'assignment_reminder';
  data: {
    subjectName?: string;
    percentage?: number;
    title?: string;
    deadline?: string;
    details?: string;
  };
}

/**
 * Sends a WhatsApp notification to a student
 */
export const sendWhatsAppNotification = async (
  payload: WhatsAppNotificationPayload
): Promise<{ success: boolean; messageId?: string; simulated?: boolean }> => {
  const token = process.env.WHATSAPP_API_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  // Format message text based on alert type
  let alertMessage = '';

  switch (payload.messageType) {
    case 'attendance_warning':
      alertMessage =
        `🚨 *JCET-Bridge Alert: Low Attendance Warning*\n\n` +
        `Dear ${payload.studentName},\n` +
        `Your attendance in *${payload.data.subjectName}* has dropped to *${payload.data.percentage}%*, which is below the mandatory VTU 75% threshold.\n\n` +
        `Please meet your course coordinator immediately to regularize your attendance.`;
      break;

    case 'urgent_announcement':
      alertMessage =
        `📢 *JCET-Bridge: Urgent Examination Notice*\n\n` +
        `*${payload.data.title}*\n\n` +
        `${payload.data.details || 'Please check the JCET Bridge student portal for details.'}`;
      break;

    case 'assignment_reminder':
      alertMessage =
        `⏰ *JCET-Bridge: Assignment Deadline Reminder*\n\n` +
        `Dear ${payload.studentName},\n` +
        `Your assignment for *${payload.data.subjectName}* is due on *${payload.data.deadline}*.\n` +
        `Please submit your coursework on the portal before the deadline.`;
      break;
  }

  // If live credentials are not yet supplied, simulate successfully for development
  if (!token || !phoneNumberId) {
    console.log(
      `💬 [WhatsApp Simulated Alert] To: ${payload.toPhoneNumber} | Type: ${payload.messageType}\n${alertMessage}`
    );
    return { success: true, simulated: true };
  }

  try {
    const url = `https://graph.facebook.com/v19.0/${phoneNumberId}/messages`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: payload.toPhoneNumber.replace('+', ''),
        type: 'text',
        text: { body: alertMessage },
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error('WhatsApp API response error:', errorData);
      return { success: false };
    }

    const result = await response.json();
    return { success: true, messageId: result.messages?.[0]?.id };
  } catch (error) {
    console.error('Failed to send WhatsApp message:', error);
    return { success: false };
  }
};

