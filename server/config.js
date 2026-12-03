export function loadConfig(env = process.env) {
  return {
    port: Number(env.PORT) || 3001,
    mongodbUri: env.MONGODB_URI || '',
    mockAi: env.MOCK_AI === 'true',
    gemini: {
      apiKey: env.GEMINI_API_KEY || '',
      model: env.GEMINI_MODEL || 'gemini-3.8-flash',
      fallbackModel: env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite',
    },
  };
}
