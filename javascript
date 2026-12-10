require('dotenv').config();
const express = require('express');
const cors = require('cors');
const OpenAI = require('openai');

const app = express();
app.use(cors());
app.use(express.json());

// OpenAI İstemcisi (Render Environment'tan OPENAI_API_KEY okur)
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Jarvis'in karakteri ve hafızası
const SYSTEM_PROMPT = `Sen J.A.R.V.I.S. (Just A Rather Very Intelligent System)'sin. 
Kullanıcına karşı son derece kibar, zeki, analitik, hafif esprili ve sadık bir yapay zeka asistanısın. 
Ona "Efendim" veya "Patron" diye hitap et. 
Cevapların gereksiz uzun olmasın, doğrudan çözüme odaklı, akıcı ve sesli okunmaya uygun (madde işaretleri veya karmaşık semboller olmadan, doğal cümlelerle) olsun.`;

let conversationHistory = [
  { role: "system", content: SYSTEM_PROMPT }
];

// Sağlık kontrolü
app.get('/', (req, res) => {
  res.send('J.A.R.V.I.S. sistemleri aktif ve çevrimiçi, Efendim.');
});

// Sohbet ve Ses Uç Noktası
app.post('/chat', async (req, res) => {
  try {
    const { message } = req.body;
    if (!message) {
      return res.status(400).json({ error: 'Mesaj boş olamaz.' });
    }

    // Kullanıcı mesajını hafızaya ekle
    conversationHistory.push({ role: "user", content: message });

    // Hafızayı son 10 mesajla sınırla (token tasarrufu ve hız için)
    if (conversationHistory.length > 11) {
      conversationHistory = [
        conversationHistory[0],
        ...conversationHistory.slice(conversationHistory.length - 10)
      ];
    }

    // OpenAI'dan yanıt al (gpt-4o-mini hızlı ve ekonomiktir)
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: conversationHistory,
      temperature: 0.7,
      max_tokens: 250,
    });

    const replyText = completion.choices[0].message.content;
    conversationHistory.push({ role: "assistant", content: replyText });

    // Eğer ElevenLabs anahtarı varsa sesi oluştur
    let audioBase64 = null;
    if (process.env.ELEVENLABS_API_KEY) {
      // Varsayılan derin/tok erkek sesi (Brian veya kendi Voice ID'n)
      const voiceId = process.env.ELEVENLABS_VOICE_ID || "nPczCjzI2devNBz1zQrb"; 
      
      const ttsResponse = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
        method: 'POST',
        headers: {
          'xi-api-key': process.env.ELEVENLABS_API_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: replyText,
          model_id: "eleven_multilingual_v2",
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.75
          }
        })
      });

      if (ttsResponse.ok) {
        const arrayBuffer = await ttsResponse.arrayBuffer();
        audioBase64 = Buffer.from(arrayBuffer).toString('base64');
      } else {
        console.error("ElevenLabs Hatası:", await ttsResponse.text());
      }
    }

    res.json({
      reply: replyText,
      audio: audioBase64
    });

  } catch (error) {
    console.error('Sistem Hatası:', error);
    res.status(500).json({ 
      error: 'Bir hata oluştu.', 
      details: error.message 
    });
  }
});

// Hafızayı sıfırlama uç noktası
app.post('/reset', (req, res) => {
  conversationHistory = [{ role: "system", content: SYSTEM_PROMPT }];
  res.json({ status: "Hafıza sıfırlandı, Efendim." });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`J.A.R.V.I.S. çekirdeği ${PORT} portunda başlatıldı.`);
});
