const express = require('express');
const app = express();
const port = process.env.PORT || 3000;

app.get('/', (req, res) => {
  res.send('Bot is alive and running!');
});

app.listen(port, () => {
  console.log(`Express server listening on port ${port}`);
});

const { Client, GatewayIntentBits, ChannelType } = require('discord.js');
const { joinVoiceChannel, entersState, VoiceConnectionStatus } = require('@discordjs/voice');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
  ],
});

client.once('clientReady', async () => {
  console.log(`Logged in as ${client.user.tag}!`);

  const channelId = '1553108072510259330';

  try {
    const channel = await client.channels.fetch(channelId);

    if (
      !channel ||
      (channel.type !== ChannelType.GuildVoice && channel.type !== ChannelType.GuildStageVoice)
    ) {
      console.log('Voice channel not found or invalid ID!');
      return;
    }

    const connection = joinVoiceChannel({
      channelId: channel.id,
      guildId: channel.guild.id,
      adapterCreator: channel.guild.voiceAdapterCreator,
      selfDeaf: true,
      selfMute: false,
    });

    connection.on('error', (err) => {
      console.error('Voice connection error:', err.message);
    });

    await entersState(connection, VoiceConnectionStatus.Ready, 15_000);
    console.log(`Successfully connected to ${channel.name}`);
  } catch (err) {
    console.error('Failed to fetch/join voice channel:', err.message);
  }
});

client.login(process.env.DISCORD_TOKEN);
