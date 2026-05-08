export interface GB28181Device {
  deviceId: string;
  name: string;
  manufacturer: string;
  ipAddress: string;
  port: number;
  channelCount: number;
  status: "online" | "offline";
}

export interface GB28181StreamRequest {
  deviceId: string;
  channelId: string;
  streamType: "main" | "sub";
  protocol: "rtp_over_udp" | "rtp_over_tcp" | "webrtc" | "hls" | "flv";
}

export interface GB28181StreamResponse {
  streamId: string;
  ssrc: string;
  mediaServerIp: string;
  mediaServerPort: number;
  playbackUrl: string;
  protocol: string;
  expiresAt: string;
}

const GB28181_DEFAULTS = {
  sipServerId: "34020000002000000001",
  sipDomain: "3402000000",
  sipServerIp: process.env.GB28181_SIP_IP || "127.0.0.1",
  sipServerPort: 5060,
  mediaServerIp: process.env.GB28181_MEDIA_IP || "127.0.0.1",
  mediaServerPort: 10000,
};

export function buildInviteSdp(
  req: GB28181StreamRequest,
  localIp: string,
  localPort: number
): string {
  const ssrc = generateSsrc(req.deviceId, req.channelId);
  return [
    "v=0",
    `o=${req.deviceId} 0 0 IN IP4 ${localIp}`,
    `s=Play`,
    `c=IN IP4 ${localIp}`,
    `t=0 0`,
    `m=video ${localPort} RTP/AVP 96`,
    `a=rtpmap:96 H264/90000`,
    `a=fmtp:96 profile-level-id=42e01f`,
    `a=sendonly`,
    `y=${ssrc}`,
    `f=v/2/4/8/6/0/0/0/0`,
    "" ,
  ].join("\r\n");
}

function generateSsrc(deviceId: string, channelId: string): string {
  const hash = (deviceId + channelId).split("").reduce((acc, ch) => {
    return ((acc << 5) - acc + ch.charCodeAt(0)) | 0;
  }, 0);
  return String(Math.abs(hash) % 0xffffffff).padStart(10, "0");
}

export function parseDeviceList(xmlText: string): GB28181Device[] {
  const devices: GB28181Device[] = [];
  const itemRegex = /<Item([^>]*)>([\s\S]*?)<\/Item>/g;
  let m: RegExpExecArray | null;
  while ((m = itemRegex.exec(xmlText)) !== null) {
    const attrs = m[1];
    const content = m[2];
    const deviceId = extractTag(content, "DeviceID") || extractAttr(attrs, "DeviceID");
    if (!deviceId) continue;
    devices.push({
      deviceId,
      name: extractTag(content, "Name") || deviceId,
      manufacturer: extractTag(content, "Manufacturer") || "Unknown",
      ipAddress: extractTag(content, "IPAddress") || "",
      port: parseInt(extractTag(content, "Port") || "0", 10),
      channelCount: parseInt(extractTag(content, "NumOfChannels") || "1", 10),
      status: (extractTag(content, "Status") || "off") === "ON" ? "online" : "offline",
    });
  }
  return devices;
}

function extractTag(xml: string, tag: string): string | undefined {
  const regex = new RegExp(`<${tag}>([\s\S]*?)<\/${tag}>`, "i");
  const match = regex.exec(xml);
  return match?.[1].trim();
}

function extractAttr(attrs: string, name: string): string | undefined {
  const regex = new RegExp(`${name}=["']([^"']+)["']`, "i");
  const match = regex.exec(attrs);
  return match?.[1];
}

export function buildStreamUrl(
  response: GB28181StreamResponse,
  protocol: "webrtc" | "hls" | "flv" = "flv"
): string {
  const base = `http://${response.mediaServerIp}:${response.mediaServerPort}`;
  switch (protocol) {
    case "webrtc":
      return `${base}/webrtc.html?stream=${response.streamId}`;
    case "hls":
      return `${base}/hls/${response.streamId}/live.m3u8`;
    case "flv":
    default:
      return `${base}/flv/hls/${response.streamId}.flv`;
  }
}

export { GB28181_DEFAULTS };
