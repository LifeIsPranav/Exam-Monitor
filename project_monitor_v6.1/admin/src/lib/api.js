import axios from 'axios'
import { secureStorage } from './security'

const API_BASE = '/api'

// Create axios instance with credentials support for secure cookies
const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true, // Enable sending cookies with requests
})

// Add auth token to requests (for backward compatibility and non-cookie clients)
api.interceptors.request.use((config) => {
  const token = secureStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Handle auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Don't redirect on verify endpoint (handled by AuthContext) or if already on login
      const isVerifyRequest = error.config?.url?.includes('/auth/verify')
      const isLoginPage = window.location.pathname === '/login'
      
      if (!isVerifyRequest && !isLoginPage) {
        secureStorage.removeItem('token')
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

// Auth API
export const authAPI = {
  login: (username, password) =>
    api.post('/auth/login', { username, password }),
  verify: () => api.get('/auth/verify'),
}

// Admin API
export const adminAPI = {
  getStats: () => api.get('/admin/stats'),
  getSubmissions: (params) => api.get('/admin/submissions', { params }),
  getSubmission: (id) => api.get(`/admin/submissions/${id}`),
  updateSubmission: (id, data) => api.put(`/admin/submissions/${id}`, data),
  deleteSubmission: (id) => api.delete(`/admin/submissions/${id}`),
  clearAllSubmissions: () => api.delete('/admin/submissions'),
  exportProcesses: () => api.get('/admin/export/processes'),
  exportSoftware: () => api.get('/admin/export/software'),
  deleteProcess: (submissionId, processIndex) => api.delete(`/admin/submissions/${submissionId}/process/${processIndex}`),
  deleteSoftware: (submissionId, softwareIndex) => api.delete(`/admin/submissions/${submissionId}/software/${softwareIndex}`),
}

// Flaglist API
export const flaglistAPI = {
  getFlaglist: () => api.get('/flaglist/admin'),
  addProgram: (item) => api.post('/flaglist/programs', { item }),
  removeProgram: (item) => api.delete(`/flaglist/programs/${encodeURIComponent(item)}`),
  addSoftware: (item) => api.post('/flaglist/software', { item }),
  removeSoftware: (item) => api.delete(`/flaglist/software/${encodeURIComponent(item)}`),
  bulkAddPrograms: (items) => api.post('/flaglist/programs/bulk', { items }),
  bulkAddSoftware: (items) => api.post('/flaglist/software/bulk', { items }),
}

// Settings API
export const settingsAPI = {
  getSettings: () => api.get('/settings'),
  updateSettings: (data) => api.put('/settings', data),
  downloadSnapshot: () => api.get('/settings/snapshot', { responseType: 'blob' }),
  downloadAllData: () => api.get('/settings/export-all', { responseType: 'blob' }),
}

// Registrations API
export const registrationsAPI = {
  getRegistrations: (params) => api.get('/registrations', { params }),
  addRegistration: (data) => api.post('/registrations', data),
  bulkAddRegistrations: (students) => api.post('/registrations/bulk', { students }),
  updateRegistration: (id, data) => api.put(`/registrations/${id}`, data),
  deleteRegistration: (id) => api.delete(`/registrations/${id}`),
  clearAllRegistrations: () => api.delete('/registrations'),
  checkRegistration: (email, rollNumber) => 
    api.get('/registrations/check', { params: { email, rollNumber } }),
}

// Admins API
export const adminsAPI = {
  getAdmins: () => api.get('/admins'),
  getAdmin: (id) => api.get(`/admins/${id}`),
  createAdmin: (data) => api.post('/admins', data),
  updateAdmin: (id, data) => api.put(`/admins/${id}`, data),
  deleteAdmin: (id) => api.delete(`/admins/${id}`),
}

// Builds API
export const buildsAPI = {
  getBuilds: () => api.get('/admin/builds'),
  addBuild: (data) => api.post('/admin/builds', data),
  toggleBuild: (id) => api.patch(`/admin/builds/${id}/toggle`),
  deleteBuild: (id) => api.delete(`/admin/builds/${id}`),
  enableAllBuilds: () => api.patch('/admin/builds/enable-all'),
}

// Add builds to adminAPI for convenience
adminAPI.getBuilds = buildsAPI.getBuilds
adminAPI.addBuild = buildsAPI.addBuild
adminAPI.toggleBuild = buildsAPI.toggleBuild
adminAPI.deleteBuild = buildsAPI.deleteBuild
adminAPI.enableAllBuilds = buildsAPI.enableAllBuilds

// IP Whitelist API
export const ipWhitelistAPI = {
  getEntries: (params) => api.get('/ip-whitelist', { params }),
  addEntry: (data) => api.post('/ip-whitelist', data),
  bulkAddEntries: (entries) => api.post('/ip-whitelist/bulk', { entries }),
  updateEntry: (id, data) => api.put(`/ip-whitelist/${id}`, data),
  deleteEntry: (id) => api.delete(`/ip-whitelist/${id}`),
  clearAll: () => api.delete('/ip-whitelist'),
  checkIP: (ip, platform) => api.get('/ip-whitelist/check', { params: { ip, platform } }),
}

// IP Blacklist API
export const ipBlacklistAPI = {
  getEntries: (params) => api.get('/ip-blacklist', { params }),
  addEntry: (data) => api.post('/ip-blacklist', data),
  bulkAddEntries: (entries) => api.post('/ip-blacklist/bulk', { entries }),
  updateEntry: (id, data) => api.put(`/ip-blacklist/${id}`, data),
  deleteEntry: (id) => api.delete(`/ip-blacklist/${id}`),
  clearAll: () => api.delete('/ip-blacklist'),
  checkIP: (ip, platform) => api.get('/ip-blacklist/check', { params: { ip, platform } }),
  checkIPStatus: (ip, platform) => api.get('/ip-blacklist/status', { params: { ip, platform } }),
}

// Admin Logs API
export const adminLogsAPI = {
  getLogs: (params) => api.get('/admin-logs', { params }),
  getActions: () => api.get('/admin-logs/actions'),
  getStats: () => api.get('/admin-logs/stats'),
  clearAll: () => api.delete('/admin-logs'),
}

// BSSID Pool API
export const bssidPoolAPI = {
  // Pool operations
  getPools: () => api.get('/bssid/pools'),
  getPool: (poolId) => api.get(`/bssid/pools/${poolId}`),
  createPool: (data) => api.post('/bssid/pools', data),
  updatePool: (poolId, data) => api.put(`/bssid/pools/${poolId}`, data),
  deletePool: (poolId) => api.delete(`/bssid/pools/${poolId}`),
  clearAllPools: () => api.delete('/bssid/pools'),
  exportPools: () => api.get('/bssid/export'),
  
  // Entry operations within pools
  getEntries: (poolId, params) => api.get(`/bssid/pools/${poolId}/entries`, { params }),
  addEntry: (poolId, data) => api.post(`/bssid/pools/${poolId}/entries`, data),
  importEntries: (poolId, entries) => api.post(`/bssid/pools/${poolId}/entries/import`, { entries }),
  clearPoolEntries: (poolId) => api.delete(`/bssid/pools/${poolId}/entries`),
  
  // Individual entry operations
  updateEntry: (entryId, data) => api.put(`/bssid/entries/${entryId}`, data),
  deleteEntry: (entryId) => api.delete(`/bssid/entries/${entryId}`),
  
  // BSSID check
  checkBSSID: (bssid) => api.get('/bssid/check', { params: { bssid } }),
}

// Permission Requests API
export const permissionRequestsAPI = {
  getRequests: (params) => api.get('/permission-requests', { params }),
  getMyRequests: () => api.get('/permission-requests/my-requests'),
  createRequest: (data) => api.post('/permission-requests', data),
  reviewRequest: (id, data) => api.put(`/permission-requests/${id}`, data),
  revokePermission: (adminId, data) => api.post(`/permission-requests/revoke/${adminId}`, data),
  checkPermission: (permissionType) => api.get(`/permission-requests/check/${permissionType}`),
  getPendingCount: () => api.get('/permission-requests/pending-count'),
}

// Add registrations to adminAPI for convenience
adminAPI.registrations = registrationsAPI

export default api
