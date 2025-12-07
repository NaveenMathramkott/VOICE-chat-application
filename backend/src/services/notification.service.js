import admin from '../config/firebase.config.js';
import Notification from '../models/Notification.js';

/**
 * Send push notification to a single device
 */
export const sendPushNotification = async (fcmToken, notification, data = {}) => {
  try {
    if (!fcmToken) {
      console.warn('No FCM token provided');
      return null;
    }

    const message = {
      token: fcmToken,
      notification: {
        title: notification.title,
        body: notification.body,
      },
      data: {
        ...data,
        clickAction: 'FLUTTER_NOTIFICATION_CLICK',
      },
      android: {
        priority: 'high',
        notification: {
          channelId: 'chat_messages',
          sound: 'default',
        },
      },
      apns: {
        payload: {
          aps: {
            sound: 'default',
            badge: 1,
          },
        },
      },
    };

    const response = await admin.messaging().send(message);
    console.log('Push notification sent successfully:', response);
    return response;
  } catch (error) {
    console.error('Error sending push notification:', error);
    
    // Handle invalid token errors
    if (error.code === 'messaging/invalid-registration-token' ||
        error.code === 'messaging/registration-token-not-registered') {
      console.warn('Invalid or unregistered FCM token');
    }
    
    return null;
  }
};

/**
 * Send push notification to multiple devices
 */
export const sendMulticastNotification = async (fcmTokens, notification, data = {}) => {
  try {
    if (!fcmTokens || fcmTokens.length === 0) {
      console.warn('No FCM tokens provided');
      return null;
    }

    // Filter out invalid tokens
    const validTokens = fcmTokens.filter((token) => token && token.trim() !== '');

    if (validTokens.length === 0) {
      console.warn('No valid FCM tokens provided');
      return null;
    }

    const message = {
      tokens: validTokens,
      notification: {
        title: notification.title,
        body: notification.body,
      },
      data: {
        ...data,
        clickAction: 'FLUTTER_NOTIFICATION_CLICK',
      },
      android: {
        priority: 'high',
        notification: {
          channelId: 'chat_messages',
          sound: 'default',
        },
      },
      apns: {
        payload: {
          aps: {
            sound: 'default',
            badge: 1,
          },
        },
      },
    };

    const response = await admin.messaging().sendMulticast(message);
    console.log(`Push notifications sent: ${response.successCount}/${validTokens.length} successful`);
    
    // Log failed tokens
    if (response.failureCount > 0) {
      response.responses.forEach((resp, idx) => {
        if (!resp.success) {
          console.error(`Failed to send to token ${validTokens[idx]}:`, resp.error);
        }
      });
    }

    return response;
  } catch (error) {
    console.error('Error sending multicast notification:', error);
    return null;
  }
};

/**
 * Create and save notification to database
 */
export const createNotification = async (userId, type, title, body, data = {}) => {
  try {
    const notification = new Notification({
      userId,
      type,
      title,
      body,
      data,
    });

    await notification.save();
    return notification;
  } catch (error) {
    console.error('Error creating notification:', error);
    throw error;
  }
};

/**
 * Send notification with database record
 */
export const sendAndSaveNotification = async (userId, fcmToken, type, title, body, data = {}) => {
  try {
    // Create notification record in database
    const notification = await createNotification(userId, type, title, body, data);

    // Send push notification
    if (fcmToken) {
      await sendPushNotification(fcmToken, { title, body }, data);
    }

    return notification;
  } catch (error) {
    console.error('Error in sendAndSaveNotification:', error);
    throw error;
  }
};

/**
 * Send new message notification
 */
export const sendMessageNotification = async (recipient, sender, message) => {
  try {
    const title = sender.username;
    const body = message.messageType === 'text' 
      ? message.content 
      : `Sent a ${message.messageType}`;

    const data = {
      type: 'message',
      chatId: message.chat.toString(),
      messageId: message._id.toString(),
      senderId: sender._id.toString(),
    };

    await sendAndSaveNotification(
      recipient._id,
      recipient.fcmToken,
      'message',
      title,
      body,
      data
    );
  } catch (error) {
    console.error('Error sending message notification:', error);
  }
};

/**
 * Send call notification
 */
export const sendCallNotification = async (recipient, caller, callType) => {
  try {
    const title = `Incoming ${callType} call`;
    const body = `${caller.username} is calling you...`;

    const data = {
      type: 'call',
      callType,
      callerId: caller._id.toString(),
    };

    await sendAndSaveNotification(
      recipient._id,
      recipient.fcmToken,
      'call',
      title,
      body,
      data
    );
  } catch (error) {
    console.error('Error sending call notification:', error);
  }
};

/**
 * Send group notification
 */
export const sendGroupNotification = async (recipients, title, body, chatId) => {
  try {
    const fcmTokens = recipients
      .map((user) => user.fcmToken)
      .filter((token) => token);

    if (fcmTokens.length > 0) {
      await sendMulticastNotification(fcmTokens, { title, body }, {
        type: 'group',
        chatId: chatId.toString(),
      });
    }

    // Save notifications to database
    const notifications = recipients.map((user) =>
      createNotification(user._id, 'group', title, body, { chatId: chatId.toString() })
    );

    await Promise.all(notifications);
  } catch (error) {
    console.error('Error sending group notification:', error);
  }
};

export default {
  sendPushNotification,
  sendMulticastNotification,
  createNotification,
  sendAndSaveNotification,
  sendMessageNotification,
  sendCallNotification,
  sendGroupNotification,
};
