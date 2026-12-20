const express = require('express');
const { Client } = require('discord.js-selfbot-v13');
const {
  joinVoiceChannel,
  entersState,
  VoiceConnectionStatus,
} = require('@discordjs/voice');

const app = express();
const PORT = process.env.PORT || 3000;
app.get('/', (_req, res) => res.status(200).send('OK'));
app.listen(PORT, () => console.log(`HTTP server listening on ${PORT}`));

const TOKEN = process.env.DISCORD_TOKEN || process.env.TOKEN;
const VOICE_CHANNEL_ID = process.env.CHANNEL_ID || '1553108072510259330';

if (!TOKEN) {
  console.error('Missing DISCORD_TOKEN in environment variables');
  process.exit(1);
}

const client = new Client();
let isReconnecting = false;
let currentConnection = null;

async function joinTargetVoice() {
  if (isReconnecting) return;
  isReconnecting = true;

  try {
    const channel = await client.channels.fetch(VOICE_CHANNEL_ID);
    if (!channel || !channel.isVoiceBased()) {
      console.log('Voice channel not found or invalid');
      return;
    }

    if (currentConnection) {
      try {
        currentConnection.destroy();
      } catch {}
    }

    const connection = joinVoiceChannel({
      channelId: channel.id,
      guildId: channel.guild.id,
      adapterCreator: channel.guild.voiceAdapterCreator,
      selfDeaf: false,
      selfMute: false,
    });

    currentConnection = connection;

    connection.on(VoiceConnectionStatus.Disconnected, async () => {
      try {
        await Promise.race([
          entersState(connection, VoiceConnectionStatus.Signalling, 5_000),
          entersState(connection, VoiceConnectionStatus.Connecting, 5_000),
        ]);
      } catch {
        console.log('Voice disconnected, retrying in 15s...');
        connection.destroy();
        currentConnection = null;
        setTimeout(joinTargetVoice, 15_000);
      }
    });

    connection.on(VoiceConnectionStatus.Destroyed, () => {
      currentConnection = null;
    });

    connection.on('error', (err) => {
      console.error('Voice connection error:', err.message);
    });

    console.log(`Joined voice channel: ${channel.id}`);
  } catch (err) {
    console.error('Failed to join voice, retrying in 20s:', err.message);
    setTimeout(joinTargetVoice, 20_000);
  } finally {
    isReconnecting = false;
  }
}

client.once('ready', () => {
  console.log(`Logged in as ${client.user?.tag || 'account'}`);
  joinTargetVoice();
});

client.on('error', (err) => {
  console.error('Client error:', err.message);
});

setInterval(() => {
  if (!client.isReady()) return;
  const guild = client.guilds.cache.find((g) => g.channels.cache.has(VOICE_CHANNEL_ID));
  const me = guild?.members?.me;
  if (guild && me && me.voice?.channelId !== VOICE_CHANNEL_ID) {
    console.log('Not in target voice channel, reconnecting...');
    joinTargetVoice();
  }
}, 300_000);

client.login(TOKEN).catch((err) => {
  console.error('Login failed:', err.message);
  process.exit(1);
});
