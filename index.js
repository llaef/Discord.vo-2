const {
  joinVoiceChannel,
  entersState,
  VoiceConnectionStatus,
} = require('@discordjs/voice');

const VOICE_CHANNEL_ID = process.env.CHANNEL_ID || '1553108072510259330';
let isReconnecting = false;
let currentConnection = null;

async function joinTargetVoice(client) {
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
        console.log('Voice disconnected, retrying in 8s...');
        connection.destroy();
        currentConnection = null;
        setTimeout(() => joinTargetVoice(client), 8_000);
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
    console.error('Failed to join voice, retrying in 10s:', err.message);
    setTimeout(() => joinTargetVoice(client), 10_000);
  } finally {
    isReconnecting = false;
  }
}

client.once('ready', () => {
  console.log(`Logged in as ${client.user.tag}`);
  joinTargetVoice(client);
});

setInterval(() => {
  if (!client.isReady()) return;
  const guild = client.guilds.cache.find((g) => g.channels.cache.has(VOICE_CHANNEL_ID));
  const me = guild?.members?.me;
  if (guild && me && me.voice?.channelId !== VOICE_CHANNEL_ID) {
    console.log('Not in target voice channel, reconnecting...');
    joinTargetVoice(client);
  }
}, 300_000);
