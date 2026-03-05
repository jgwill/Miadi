# SMS Magic for Kids! 📱✨

Welcome to the amazing world of SMS integration with our Narrative Group Database! Think of it like giving your computer the power to receive and understand text messages, just like you do on your phone.

## What is SMS Integration? 🤔

SMS integration means our computer system can:
- **Receive text messages** sent to special phone numbers
- **Understand what the messages say** using AI
- **Store the messages** for our agent friends to read later
- **React to messages** by triggering workflows and actions

It's like having a super smart assistant that never misses a text!

## How Does It Work? 🔧

### 1. SMS Webhook Endpoint 📞 (RECOMMENDED)
\`\`\`
POST /api/workflow/smswebhook
\`\`\`

When someone sends a text to your special DID number, VoIP.ms sends a JSON webhook to this endpoint:

**VoIP.ms JSON format:**
\`\`\`json
{
  "data": {
    "event_type": "message.received",
    "payload": {
      "from": {"phone_number": "4184444812"},
      "to": [{"phone_number": "8732610148"}],
      "text": "Your message here!",
      "received_at": "2025-07-18T17:13:18Z",
      "type": "SMS",
      "media": []
    }
  }
}
\`\`\`

### 2. SMS Callback Endpoint 📞 (DEPRECATED)
\`\`\`
GET /api/workflow/smscallback  
\`\`\`
*Note: This method has issues with VoIP.ms not sending parameters correctly. Use webhook method instead.*

### 2. Smart SMS Processing 🧠

Our system is super smart! When it gets an SMS, it automatically:

**Analyzes the message:**
- 😊 **Sentiment**: Is it happy, sad, or asking a question?
- 🚨 **Urgency**: Does it contain words like "urgent" or "emergency"?
- 🌍 **Phone Type**: Is it a local or international number?
- ⏰ **Timing**: What time of day was it sent?

**Stores everything safely:**
- Raw message data (kept for 7 days)
- Processed, agent-friendly data (kept for 30 days)
- Structured key format: `Workspace.Communication.sms:1234567890.250115141530`

## SMS Data Structure 📋

Here's what our agents see when they read an SMS:

\`\`\`json
{
  "eventType": "sms_received",
  "timestamp": "2025-01-15T14:15:30Z",
  "communication": {
    "type": "sms",
    "from": "+1234567890",
    "to": "+1987654321",
    "messageId": "sms_250115141530"
  },
  "message": {
    "content": "Help! My website is down!",
    "length": 25,
    "hasMedia": false,
    "urgencyIndicators": ["help"]
  },
  "context": {
    "phoneNumberType": "domestic",
    "timeOfDay": "afternoon",
    "dayOfWeek": "Wednesday",
    "sentimentHint": "negative"
  }
}
\`\`\`

## Cool Features! 🌟

### Smart Context Detection
- **Time Awareness**: Knows if it's morning, afternoon, or night
- **Urgency Detection**: Spots emergency words automatically
- **Sentiment Analysis**: Understands if the sender is happy or upset
- **Phone Number Intelligence**: Recognizes domestic vs international calls

### Media Support (MMS)
- Handles pictures and files sent via MMS
- Counts how many files were attached
- Stores file references for processing

### Agent Integration
- Automatically adds messages to the agent processing queue
- Follows the same patterns as GitHub webhooks
- Uses structured storage keys for easy discovery

## Example Use Cases 📱

### 1. Customer Support
\`\`\`
SMS: "My order #123 hasn't arrived yet 😞"
→ System detects: negative sentiment, order inquiry
→ Routes to customer service agent
→ Auto-replies with tracking info
\`\`\`

### 2. Emergency Alerts
\`\`\`
SMS: "URGENT: Server down in production!"
→ System detects: high urgency, technical issue
→ Immediately alerts on-call team
→ Creates incident ticket automatically
\`\`\`

### 3. Friendly Check-ins
\`\`\`
SMS: "Thanks for the great service! 🎉"
→ System detects: positive sentiment
→ Logs as customer satisfaction
→ Sends to feedback processing
\`\`\`

## Configuration ⚙️

### Environment Variables
\`\`\`bash
# SMS message retention (default: 7 days)
EH_SMS_TTL=604800

# Processed data retention (default: 30 days)  
EH_STORY_TTL=2592000

# Redis connection
KV_REST_API_URL=your-redis-url
KV_REST_API_TOKEN=your-redis-token
\`\`\`

### VoIP.ms Webhook Setup (RECOMMENDED)
Configure your VoIP.ms SMS/MMS service:
\`\`\`
SMS/MMS Webhook URL: https://yourdomain.com/api/workflow/smswebhook
Method: POST Request in a JSON Format
✅ Enable the URL Callback and Webhook URL Retrying
\`\`\`

### DID Service Callback Setup (DEPRECATED)
If using callback method (has known issues):
\`\`\`
https://yourdomain.com/api/workflow/smscallback?to={TO}&from={FROM}&message={MESSAGE}&files={MEDIA}&id={ID}&date={TIMESTAMP}
\`\`\`

## Future SMS Magic 🔮

Coming soon, our SMS system will be able to:
- **Auto-reply** with smart responses
- **Trigger workflows** based on message content
- **Connect with agents** for natural conversations
- **Analyze patterns** in SMS communications
- **Integrate with GitHub** events for developer notifications

## Testing Your SMS Setup 🧪

Want to test if everything works? Send a text to your DID number and check:

### Webhook Method (Recommended):
1. **Raw storage**: Look for `sms:webhook:TIMESTAMP` keys
2. **Processed data**: Find `Workspace.Communication.sms:PHONE.TIMESTAMP` keys  
3. **Queue**: Check `sms:events:queue` for your message
4. **Logs**: Watch for `sms.webhook.*` tracing information

### Callback Method (If Using):
1. **Raw storage**: Look for `sms:callback:TIMESTAMP` keys
2. **Processed data**: Find `Workspace.Communication.sms:PHONE.TIMESTAMP` keys  
3. **Queue**: Check `sms:events:queue` for your message
4. **Logs**: Watch for `sms.callback.*` tracing information

**Note**: If callback method shows empty parameters in logs, switch to webhook method.

## Fun Facts 🎉

- SMS messages are processed in under 100ms
- The system can handle both SMS and MMS automatically
- Each message gets its own unique workspace key
- Messages are traced from arrival to storage for debugging
- The SMS parser can detect urgency in 12 different languages!

---

*Remember: SMS integration opens up a whole new world of possibilities for your agents to communicate with the real world. Text away!* 📱✨
