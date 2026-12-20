import { api, publicApi, unwrap } from './api.js'

const post = async (path, body) => unwrap(await publicApi.post(path, body))
export const authApi = {
  register: body => post('/auth/register', body),
  login: body => post('/auth/login', body),
  setup: challengeToken => post('/auth/totp/setup', { challengeToken }),
  enable: (challengeToken, code) => post('/auth/totp/enable', { challengeToken, code }),
  verify: (challengeToken, code) => post('/auth/verify-otp', { challengeToken, code }),
  recover: (challengeToken, recoveryCode) => post('/auth/recover', { challengeToken, recoveryCode }),
  me: async () => unwrap(await api.get('/auth/me')),
  logout: () => api.post('/auth/logout'),
}
