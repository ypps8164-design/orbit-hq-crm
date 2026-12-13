/**
 * 星軌 ORBIT｜總部客戶管理系統 (HQ CRM) — Google Apps Script Web App 後端 v3
 *
 * 對應 Google Sheets 五個分頁：
 *   1. Leads     — 潛在客戶追蹤漏斗（含最後操作人 updatedBy、支援 Glide Webhook 自動匯入）
 *   2. Clients   — 正式客戶（開通 SOP、合約帳務、系統維運、最後操作人 updatedBy）
 *   3. Tweaks    — 每月微調紀錄（含最後操作人 updatedBy）
 *   4. Settings  — 系統設定（App 額度上限、內部系統清單、初始化標記）
 *   5. Accounts  — 團隊帳號與雜湊密碼、啟用狀態、版本控管（供跨裝置即時同步）
 *
 * 更新部署方式：
 *   貼上新版程式碼後請點選：
 *   「部署」→「管理部署作業」→ 點擊編輯（鉛筆圖示）→ 版本選擇「建立新版本」→「部署」
 *   （網址不變，前端與 Glide Webhook 皆無需更換網址）
 */

// API 存取金鑰（已與星軌 CRM 前端及 Glide Webhook 預設同步）
var API_TOKEN = 'orbit_hq_9k4m2x7p8w3v'

var TAIPEI_TZ = 'Asia/Taipei'

var VALID_BUSINESS_TYPES = ['跆拳道道館', '兒童運動場館', '一對一工作室']
var DEFAULT_BUSINESS_TYPE = '跆拳道道館'

var SHEET_NAMES = {
  LEADS: 'Leads',
  CLIENTS: 'Clients',
  TWEAKS: 'Tweaks',
  SETTINGS: 'Settings',
  ACCOUNTS: 'Accounts',
}

var HEADERS = {
  Leads: [
    'id',
    'venueName',
    'businessType',
    'source',
    'stage',
    'contactName',
    'lastContactDate',
    'notes',
    'convertedClientId',
    'updatedBy',
    'createdAt',
  ],
  Clients: [
    'id',
    'leadId',
    'venueName',
    'businessType',
    'contactName',
    'plan',
    'contractStartDate',
    'contractMonths',
    'currentMonthNumber',
    'setupFeePaid',
    'monthlyPaymentsJson',
    'onboardingJson',
    'systemStatus',
    'glideAccountNote',
    'appUrl',
    'lastMaintainedDate',
    'testimonialStatus',
    'countsTowardQuota',
    'updatedBy',
    'createdAt',
  ],
  Tweaks: [
    'id',
    'clientId',
    'month',
    'date',
    'summary',
    'status',
    'billingType',
    'extraQuoteAmount',
    'updatedBy',
  ],
  Settings: ['key', 'value', 'updatedAt'],
  Accounts: [
    'id',
    'name',
    'role',
    'passwordHash',
    'isDefaultPassword',
    'active',
    'sessionVersion',
    'updatedAt',
  ],
}

/**
 * 可手動在 Apps Script 編輯器執行一次，自動建立五個分頁與標題列
 */
function setupSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet()
  ensureAllSheets_(ss)
  return 'OK: 已確認 Leads / Clients / Tweaks / Settings / Accounts 五個分頁'
}

/**
 * 可手動在 Apps Script 編輯器執行，模擬測試 Glide Webhook 巢狀格式寫入一筆體驗版名單
 */
function testGlideWebhook() {
  var mockEvent = {
    parameter: { action: 'glide_lead', token: API_TOKEN },
    postData: {
      contents: JSON.stringify({
        params: {
          studioName: { value: '星軌測試道館' },
          contactName: { value: '王館長' },
          contactInfo: { value: '0912-345-678 / LINE: wang_tkd' },
          industry: { value: '跆拳道道館' },
          note: { value: '剛體驗完免登入推廣版，想了解點名與收費功能' },
        },
      }),
    },
  }
  var res = doPost(mockEvent)
  Logger.log(res.getContent())
  return res.getContent()
}

/**
 * GET 入口：
 * - ?action=ping      → 測試連線
 * - ?action=accounts  → 僅讀取帳號驗證資訊（供鎖定畫面同步密碼與停用狀態，不含任何業務與財務資料）
 * - ?action=load      → 讀取完整 CRM 資料（預設）
 */
function doGet(e) {
  try {
    var params = (e && e.parameter) || {}
    if (!verifyToken_(params.token)) {
      return jsonResponse_({ ok: false, error: '金鑰驗證失敗（Unauthorized）' })
    }

    var action = params.action || 'load'
    var ss = SpreadsheetApp.getActiveSpreadsheet()
    ensureAllSheets_(ss)

    if (action === 'ping') {
      return jsonResponse_({
        ok: true,
        spreadsheetName: ss.getName(),
        sheets: [
          SHEET_NAMES.LEADS,
          SHEET_NAMES.CLIENTS,
          SHEET_NAMES.TWEAKS,
          SHEET_NAMES.SETTINGS,
          SHEET_NAMES.ACCOUNTS,
        ],
        serverTime: new Date().toISOString(),
      })
    }

    if (action === 'accounts') {
      return jsonResponse_({
        ok: true,
        accounts: loadAccounts_(ss),
        serverTime: new Date().toISOString(),
      })
    }

    if (action === 'load') {
      var payload = loadAllData_(ss)
      return jsonResponse_({
        ok: true,
        initialized: payload.initialized,
        data: payload.data,
        serverTime: new Date().toISOString(),
      })
    }

    return jsonResponse_({ ok: false, error: '不支援的 GET action：' + action })
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err && err.message ? err.message : err) })
  }
}

/**
 * POST 入口：
 * 1. CRM 前端同步：body { action: 'save', token?: string, data: CrmData }
 * 2. Glide Trigger Webhook：URL ?action=glide_lead(&token=...) 或 body { action: 'glide_lead', ... }
 *    同時相容 Glide 巢狀格式 (payload.params[key].value) 與扁平格式 (payload[key])
 */
function doPost(e) {
  var lock = LockService.getScriptLock()
  try {
    lock.waitLock(15000)

    var urlParams = (e && e.parameter) || {}
    var rawBody = (e && e.postData && e.postData.contents) || '{}'
    var body = parseRequestBody_(rawBody)

    var token = urlParams.token || extractWebhookField_(body, 'token', '')
    if (!verifyToken_(token)) {
      return jsonResponse_({ ok: false, error: '金鑰驗證失敗（Unauthorized）' })
    }

    var action = urlParams.action || extractWebhookField_(body, 'action', '') || 'save'
    var ss = SpreadsheetApp.getActiveSpreadsheet()
    ensureAllSheets_(ss)

    // 分支 1：Glide Trigger Webhook 自動新增潛在客戶
    if (action === 'glide_lead') {
      var createdLead = handleGlideLeadWebhook_(ss, body, urlParams)
      return jsonResponse_({
        ok: true,
        action: 'glide_lead',
        lead: createdLead,
        serverTime: new Date().toISOString(),
      })
    }

    // 分支 2：CRM 前端完整資料同步寫入
    if (action === 'save') {
      if (!body.data || typeof body.data !== 'object') {
        return jsonResponse_({ ok: false, error: '缺少有效的 data 內容' })
      }
      var savedAt = saveAllData_(ss, body.data)
      return jsonResponse_({
        ok: true,
        updatedAt: savedAt,
        counts: {
          leads: (body.data.leads || []).length,
          clients: (body.data.clients || []).length,
          tweaks: (body.data.tweaks || []).length,
          accounts: (body.data.accounts || []).length,
        },
      })
    }

    return jsonResponse_({ ok: false, error: '不支援的 POST action：' + action })
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err && err.message ? err.message : err) })
  } finally {
    try {
      lock.releaseLock()
    } catch (_) {
      // ignore
    }
  }
}

// ============================================================
// Glide Trigger Webhook 解析與寫入邏輯
// ============================================================

function parseRequestBody_(rawBody) {
  if (!rawBody) return {}
  try {
    var parsed = JSON.parse(rawBody)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch (_) {
    return {}
  }
}

/**
 * 雙格式相容取值函式：
 * 1. Glide 巢狀格式：payload.params[key].value（或 payload.params[key]）
 * 2. 一般扁平格式：payload[key]（或 payload[key].value）
 * 3. URL Query 參數備援：urlParams[key]
 */
function extractWebhookField_(payload, key, fallbackUrlParam) {
  var rawVal = undefined

  if (payload && typeof payload === 'object') {
    // 1. 優先檢查 Glide 常見的 payload.params[key].value / payload.params[key]
    if (payload.params && typeof payload.params === 'object') {
      var pEntry = findCaseInsensitive_(payload.params, key)
      if (pEntry !== undefined && pEntry !== null) {
        if (typeof pEntry === 'object' && 'value' in pEntry) {
          rawVal = pEntry.value
        } else {
          rawVal = pEntry
        }
      }
    }

    // 2. 檢查扁平格式 payload[key]（亦支援 payload[key].value）
    if (rawVal === undefined || rawVal === null || String(rawVal).trim() === '') {
      var flatEntry = findCaseInsensitive_(payload, key)
      if (flatEntry !== undefined && flatEntry !== null) {
        if (typeof flatEntry === 'object' && 'value' in flatEntry) {
          rawVal = flatEntry.value
        } else if (typeof flatEntry !== 'object') {
          rawVal = flatEntry
        }
      }
    }
  }

  // 3. 若 Body 未傳，退回檢查 URL Query 參數
  if (
    (rawVal === undefined || rawVal === null || String(rawVal).trim() === '') &&
    fallbackUrlParam !== undefined &&
    fallbackUrlParam !== null
  ) {
    rawVal = fallbackUrlParam
  }

  if (rawVal === undefined || rawVal === null) return ''
  return String(rawVal).trim()
}

function findCaseInsensitive_(obj, targetKey) {
  if (!obj || typeof obj !== 'object') return undefined
  if (Object.prototype.hasOwnProperty.call(obj, targetKey)) {
    return obj[targetKey]
  }
  var lower = String(targetKey).toLowerCase()
  var keys = Object.keys(obj)
  for (var i = 0; i < keys.length; i++) {
    if (keys[i].toLowerCase() === lower) {
      return obj[keys[i]]
    }
  }
  return undefined
}

function normalizeBusinessType_(rawIndustry) {
  var text = String(rawIndustry || '').trim()
  if (!text) {
    return { businessType: DEFAULT_BUSINESS_TYPE, customIndustry: '' }
  }
  for (var i = 0; i < VALID_BUSINESS_TYPES.length; i++) {
    if (text === VALID_BUSINESS_TYPES[i]) {
      return { businessType: VALID_BUSINESS_TYPES[i], customIndustry: '' }
    }
  }
  // 關鍵字寬鬆對應，同時保留原始文字避免資訊遺失
  if (text.indexOf('跆拳') !== -1 || text.indexOf('道館') !== -1 || text.indexOf('武術') !== -1) {
    return { businessType: '跆拳道道館', customIndustry: text }
  }
  if (text.indexOf('兒童') !== -1 || text.indexOf('體適能') !== -1 || text.indexOf('幼兒') !== -1) {
    return { businessType: '兒童運動場館', customIndustry: text }
  }
  if (text.indexOf('一對一') !== -1 || text.indexOf('工作室') !== -1 || text.indexOf('私教') !== -1 || text.indexOf('健身') !== -1) {
    return { businessType: '一對一工作室', customIndustry: text }
  }
  return { businessType: DEFAULT_BUSINESS_TYPE, customIndustry: text }
}

function handleGlideLeadWebhook_(ss, body, urlParams) {
  var studioName = extractWebhookField_(body, 'studioName', urlParams.studioName)
  var contactName = extractWebhookField_(body, 'contactName', urlParams.contactName)
  var contactInfo = extractWebhookField_(body, 'contactInfo', urlParams.contactInfo)
  var industry = extractWebhookField_(body, 'industry', urlParams.industry)
  var note = extractWebhookField_(body, 'note', urlParams.note)

  var todayTaipei = Utilities.formatDate(new Date(), TAIPEI_TZ, 'yyyy-MM-dd')
  var industryResult = normalizeBusinessType_(industry)

  // 清楚整理聯絡方式與顧客需求，方便手機卡片直接閱讀
  var noteLines = []
  if (contactInfo) {
    noteLines.push('聯絡方式：' + contactInfo)
  }
  if (industryResult.customIndustry) {
    noteLines.push('填寫業態：' + industryResult.customIndustry)
  }
  if (note) {
    noteLines.push('需求說明：' + note)
  }

  var newLead = {
    id: 'lead-glide-' + new Date().getTime() + '-' + Math.floor(Math.random() * 10000),
    venueName: studioName || contactName || '體驗版新名單',
    businessType: industryResult.businessType,
    source: '星軌體驗版表單',
    stage: 'trial',
    contactName: contactName || '未填寫',
    lastContactDate: todayTaipei,
    notes: noteLines.join('\n'),
    convertedClientId: '',
    updatedBy: 'Glide 自動匯入',
    createdAt: todayTaipei,
  }

  var leadsSheet = ss.getSheetByName(SHEET_NAMES.LEADS)
  ensureSheetHeaders_(leadsSheet, HEADERS.Leads)

  // 依目前標題列順序組出列資料，確保欄位 100% 對齊
  var currentHeaders = leadsSheet
    .getRange(1, 1, 1, leadsSheet.getLastColumn())
    .getValues()[0]
  var rowValues = currentHeaders.map(function (h) {
    var key = String(h || '').trim()
    return newLead[key] !== undefined && newLead[key] !== null
      ? String(newLead[key])
      : ''
  })

  // 插入在第 2 列（標題列正下方），讓最新進來的體驗版名單直接排在漏斗最上方
  if (leadsSheet.getLastRow() >= 2) {
    leadsSheet.insertRowBefore(2)
  }
  var targetRange = leadsSheet.getRange(2, 1, 1, rowValues.length)
  targetRange.setNumberFormat('@')
  targetRange.setValues([rowValues])

  touchSettingsTimestamp_(ss)
  return newLead
}

function ensureSheetHeaders_(sheet, expectedHeaders) {
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, expectedHeaders.length).setValues([expectedHeaders])
    sheet.setFrozenRows(1)
    sheet.getRange(1, 1, 1, expectedHeaders.length).setFontWeight('bold')
    return
  }

  // 若舊版試算表尚未包含新欄位（例如 updatedBy），自動補在最右側避免寫入遺失
  var lastCol = sheet.getLastColumn()
  var existing = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) {
    return String(h || '').trim()
  })
  for (var i = 0; i < expectedHeaders.length; i++) {
    if (existing.indexOf(expectedHeaders[i]) === -1) {
      lastCol += 1
      var headerCell = sheet.getRange(1, lastCol)
      headerCell.setValue(expectedHeaders[i])
      headerCell.setFontWeight('bold')
      existing.push(expectedHeaders[i])
    }
  }
}

function touchSettingsTimestamp_(ss) {
  var sheet = ss.getSheetByName(SHEET_NAMES.SETTINGS)
  if (!sheet) return
  var nowIso = new Date().toISOString()
  var lastRow = sheet.getLastRow()
  if (lastRow <= 1) {
    var rows = [
      ['initialized', 'true', nowIso],
      ['updatedAt', nowIso, nowIso],
    ]
    var r = sheet.getRange(2, 1, rows.length, 3)
    r.setNumberFormat('@')
    r.setValues(rows)
    return
  }
  var keys = sheet.getRange(2, 1, lastRow - 1, 1).getValues()
  var foundUpdatedAt = false
  var foundInit = false
  for (var i = 0; i < keys.length; i++) {
    var k = String(keys[i][0] || '').trim()
    if (k === 'updatedAt') {
      sheet.getRange(i + 2, 2, 1, 2).setValues([[nowIso, nowIso]])
      foundUpdatedAt = true
    } else if (k === 'initialized') {
      sheet.getRange(i + 2, 2, 1, 2).setValues([['true', nowIso]])
      foundInit = true
    }
  }
  if (!foundInit) {
    sheet.appendRow(['initialized', 'true', nowIso])
  }
  if (!foundUpdatedAt) {
    sheet.appendRow(['updatedAt', nowIso, nowIso])
  }
}

// ============================================================
// 內部輔助函式
// ============================================================

function verifyToken_(token) {
  if (!API_TOKEN) return true
  return String(token || '') === String(API_TOKEN)
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON,
  )
}

function ensureAllSheets_(ss) {
  var names = [
    SHEET_NAMES.LEADS,
    SHEET_NAMES.CLIENTS,
    SHEET_NAMES.TWEAKS,
    SHEET_NAMES.SETTINGS,
    SHEET_NAMES.ACCOUNTS,
  ]
  for (var i = 0; i < names.length; i++) {
    var name = names[i]
    var sheet = ss.getSheetByName(name)
    if (!sheet) {
      sheet = ss.insertSheet(name)
    }
    ensureSheetHeaders_(sheet, HEADERS[name])
  }
}

function getTimeZone_(ss) {
  return ss.getSpreadsheetTimeZone() || TAIPEI_TZ
}

function formatDateCell_(val, tz) {
  if (val === null || val === undefined || val === '') return ''
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, tz, 'yyyy-MM-dd')
  }
  return String(val).trim()
}

function formatMonthCell_(val, tz) {
  if (val === null || val === undefined || val === '') return ''
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, tz, 'yyyy-MM')
  }
  return String(val).trim()
}

function parseBool_(val, defaultVal) {
  if (val === true || val === 'TRUE' || val === 'true' || val === 1 || val === '1') {
    return true
  }
  if (val === false || val === 'FALSE' || val === 'false' || val === 0 || val === '0') {
    return false
  }
  return defaultVal
}

function parseJsonSafe_(val, fallback) {
  if (!val) return fallback
  try {
    return JSON.parse(String(val))
  } catch (_) {
    return fallback
  }
}

function readSheetObjects_(sheet) {
  if (!sheet) return []
  var lastRow = sheet.getLastRow()
  var lastCol = sheet.getLastColumn()
  if (lastRow <= 1 || lastCol === 0) return []

  var values = sheet.getRange(1, 1, lastRow, lastCol).getValues()
  var headers = values[0]
  var rows = []

  for (var r = 1; r < values.length; r++) {
    var rowArr = values[r]
    var isEmpty = true
    var obj = {}
    for (var c = 0; c < headers.length; c++) {
      var key = String(headers[c] || '').trim()
      if (!key) continue
      var cell = rowArr[c]
      if (cell !== '' && cell !== null && cell !== undefined) {
        isEmpty = false
      }
      obj[key] = cell
    }
    if (!isEmpty) {
      rows.push(obj)
    }
  }
  return rows
}

function loadAccounts_(ss) {
  var accountRows = readSheetObjects_(ss.getSheetByName(SHEET_NAMES.ACCOUNTS))
  var accounts = []
  for (var i = 0; i < accountRows.length; i++) {
    var a = accountRows[i]
    if (!a.id) continue
    accounts.push({
      id: String(a.id),
      name: String(a.name || ''),
      role: String(a.role || 'agent') === 'admin' ? 'admin' : 'agent',
      passwordHash: String(a.passwordHash || ''),
      isDefaultPassword: parseBool_(a.isDefaultPassword, false),
      active: parseBool_(a.active, true),
      sessionVersion: Number(a.sessionVersion) || 1,
      updatedAt: String(a.updatedAt || ''),
    })
  }
  return accounts
}

function loadAllData_(ss) {
  var tz = getTimeZone_(ss)

  // 1. Leads
  var leadRows = readSheetObjects_(ss.getSheetByName(SHEET_NAMES.LEADS))
  var leads = []
  for (var i = 0; i < leadRows.length; i++) {
    var r = leadRows[i]
    if (!r.id) continue
    var lead = {
      id: String(r.id),
      venueName: String(r.venueName || ''),
      businessType: String(r.businessType || DEFAULT_BUSINESS_TYPE),
      source: String(r.source || 'Threads'),
      stage: String(r.stage || 'trial'),
      contactName: String(r.contactName || ''),
      lastContactDate: formatDateCell_(r.lastContactDate, tz),
      notes: String(r.notes || ''),
      createdAt: formatDateCell_(r.createdAt, tz),
    }
    if (r.convertedClientId) {
      lead.convertedClientId = String(r.convertedClientId)
    }
    if (r.updatedBy) {
      lead.updatedBy = String(r.updatedBy)
    }
    leads.push(lead)
  }

  // 2. Clients
  var clientRows = readSheetObjects_(ss.getSheetByName(SHEET_NAMES.CLIENTS))
  var clients = []
  for (var j = 0; j < clientRows.length; j++) {
    var c = clientRows[j]
    if (!c.id) continue
    var client = {
      id: String(c.id),
      venueName: String(c.venueName || ''),
      businessType: String(c.businessType || DEFAULT_BUSINESS_TYPE),
      contactName: String(c.contactName || ''),
      plan: String(c.plan || 'founder'),
      contractStartDate: formatDateCell_(c.contractStartDate, tz),
      contractMonths: Number(c.contractMonths) || 6,
      currentMonthNumber: Number(c.currentMonthNumber) || 1,
      setupFeePaid: parseBool_(c.setupFeePaid, false),
      monthlyPayments: parseJsonSafe_(c.monthlyPaymentsJson, {}),
      onboarding: parseJsonSafe_(c.onboardingJson, { steps: {} }),
      systemStatus: String(c.systemStatus || 'onboarding'),
      glideAccountNote: String(c.glideAccountNote || ''),
      appUrl: String(c.appUrl || ''),
      lastMaintainedDate: formatDateCell_(c.lastMaintainedDate, tz),
      testimonialStatus: String(c.testimonialStatus || 'not_due'),
      countsTowardQuota: parseBool_(c.countsTowardQuota, true),
      createdAt: formatDateCell_(c.createdAt, tz),
    }
    if (c.leadId) {
      client.leadId = String(c.leadId)
    }
    if (c.updatedBy) {
      client.updatedBy = String(c.updatedBy)
    }
    clients.push(client)
  }

  // 3. Tweaks
  var tweakRows = readSheetObjects_(ss.getSheetByName(SHEET_NAMES.TWEAKS))
  var tweaks = []
  for (var k = 0; k < tweakRows.length; k++) {
    var t = tweakRows[k]
    if (!t.id) continue
    var tweak = {
      id: String(t.id),
      clientId: String(t.clientId || ''),
      month: formatMonthCell_(t.month, tz),
      date: formatDateCell_(t.date, tz),
      summary: String(t.summary || ''),
      status: String(t.status || 'in_progress'),
      billingType: String(t.billingType || 'free_quota'),
    }
    if (t.extraQuoteAmount !== '' && t.extraQuoteAmount !== null && t.extraQuoteAmount !== undefined) {
      var amt = Number(t.extraQuoteAmount)
      if (!isNaN(amt) && amt > 0) {
        tweak.extraQuoteAmount = amt
      }
    }
    if (t.updatedBy) {
      tweak.updatedBy = String(t.updatedBy)
    }
    tweaks.push(tweak)
  }

  // 4. Settings
  var settingRows = readSheetObjects_(ss.getSheetByName(SHEET_NAMES.SETTINGS))
  var settingMap = {}
  var updatedAt = new Date().toISOString()
  for (var s = 0; s < settingRows.length; s++) {
    var sr = settingRows[s]
    if (sr.key) {
      settingMap[String(sr.key)] = sr.value
      if (sr.key === 'updatedAt' && sr.value) {
        updatedAt = String(sr.value)
      }
    }
  }

  // 5. Accounts
  var accounts = loadAccounts_(ss)

  var initialized =
    settingMap.initialized === 'true' ||
    settingMap.initialized === true ||
    leads.length > 0 ||
    clients.length > 0 ||
    tweaks.length > 0 ||
    accounts.length > 0

  var appQuotaLimit = 5
  if (settingMap.appQuotaLimit === 'unlimited' || settingMap.appQuotaLimit === 'null') {
    appQuotaLimit = null
  } else if (settingMap.appQuotaLimit !== undefined && settingMap.appQuotaLimit !== '') {
    var parsedLimit = Number(settingMap.appQuotaLimit)
    if (!isNaN(parsedLimit) && parsedLimit > 0) {
      appQuotaLimit = parsedLimit
    }
  }

  var defaultInternalApps = [
    {
      id: 'internal-stellar-prod',
      name: '恆星運動正式版',
      description: '總部自有直營場館正式系統',
      active: true,
    },
    {
      id: 'internal-orbit-demo',
      name: '星軌免登入推廣版',
      description: '業務陌生開發與體驗試用入口',
      active: true,
    },
  ]

  var internalApps = parseJsonSafe_(settingMap.internalApps, defaultInternalApps)

  return {
    initialized: initialized,
    data: {
      version: Number(settingMap.schemaVersion) || 3,
      updatedAt: updatedAt,
      leads: leads,
      clients: clients,
      tweaks: tweaks,
      settings: {
        appQuotaLimit: appQuotaLimit,
        internalApps: Array.isArray(internalApps) ? internalApps : defaultInternalApps,
      },
      accounts: accounts,
    },
  }
}

function replaceSheetRows_(sheet, headers, rows) {
  // 確保第 1 列為完整標題列，並明確清空第 2 列以後所有舊資料（即使 rows 為空陣列 [] 也會徹底清除）
  var lastRow = sheet.getLastRow()
  var lastCol = Math.max(sheet.getLastColumn(), headers.length)
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, lastCol).clearContent()
  }

  sheet.getRange(1, 1, 1, headers.length).setValues([headers])
  sheet.setFrozenRows(1)
  sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold')

  if (rows.length > 0) {
    var range = sheet.getRange(2, 1, rows.length, headers.length)
    range.setNumberFormat('@')
    range.setValues(rows)
  }
}

function saveAllData_(ss, data) {
  var nowIso = new Date().toISOString()

  // 1. Leads
  var leads = Array.isArray(data.leads) ? data.leads : []
  var leadRows = leads.map(function (l) {
    return [
      l.id || '',
      l.venueName || '',
      l.businessType || DEFAULT_BUSINESS_TYPE,
      l.source || 'Threads',
      l.stage || 'trial',
      l.contactName || '',
      l.lastContactDate || '',
      l.notes || '',
      l.convertedClientId || '',
      l.updatedBy || '',
      l.createdAt || '',
    ]
  })
  replaceSheetRows_(
    ss.getSheetByName(SHEET_NAMES.LEADS),
    HEADERS.Leads,
    leadRows,
  )

  // 2. Clients
  var clients = Array.isArray(data.clients) ? data.clients : []
  var clientRows = clients.map(function (c) {
    return [
      c.id || '',
      c.leadId || '',
      c.venueName || '',
      c.businessType || DEFAULT_BUSINESS_TYPE,
      c.contactName || '',
      c.plan || 'founder',
      c.contractStartDate || '',
      String(c.contractMonths || 6),
      String(c.currentMonthNumber || 1),
      c.setupFeePaid ? 'TRUE' : 'FALSE',
      JSON.stringify(c.monthlyPayments || {}),
      JSON.stringify(c.onboarding || { steps: {} }),
      c.systemStatus || 'onboarding',
      c.glideAccountNote || '',
      c.appUrl || '',
      c.lastMaintainedDate || '',
      c.testimonialStatus || 'not_due',
      c.countsTowardQuota === false ? 'FALSE' : 'TRUE',
      c.updatedBy || '',
      c.createdAt || '',
    ]
  })
  replaceSheetRows_(
    ss.getSheetByName(SHEET_NAMES.CLIENTS),
    HEADERS.Clients,
    clientRows,
  )

  // 3. Tweaks
  var tweaks = Array.isArray(data.tweaks) ? data.tweaks : []
  var tweakRows = tweaks.map(function (t) {
    return [
      t.id || '',
      t.clientId || '',
      t.month || '',
      t.date || '',
      t.summary || '',
      t.status || 'in_progress',
      t.billingType || 'free_quota',
      t.extraQuoteAmount !== undefined && t.extraQuoteAmount !== null
        ? String(t.extraQuoteAmount)
        : '',
      t.updatedBy || '',
    ]
  })
  replaceSheetRows_(
    ss.getSheetByName(SHEET_NAMES.TWEAKS),
    HEADERS.Tweaks,
    tweakRows,
  )

  // 4. Settings
  var settings = data.settings || {}
  var quotaStr =
    settings.appQuotaLimit === null || settings.appQuotaLimit === undefined
      ? 'unlimited'
      : String(settings.appQuotaLimit)
  var settingsRows = [
    ['initialized', 'true', nowIso],
    ['schemaVersion', String(data.version || 3), nowIso],
    ['updatedAt', nowIso, nowIso],
    ['appQuotaLimit', quotaStr, nowIso],
    ['internalApps', JSON.stringify(settings.internalApps || []), nowIso],
  ]
  replaceSheetRows_(
    ss.getSheetByName(SHEET_NAMES.SETTINGS),
    HEADERS.Settings,
    settingsRows,
  )

  // 5. Accounts
  var accounts = Array.isArray(data.accounts) ? data.accounts : []
  var accountRows = accounts.map(function (a) {
    return [
      a.id || '',
      a.name || '',
      a.role === 'admin' ? 'admin' : 'agent',
      a.passwordHash || '',
      a.isDefaultPassword ? 'TRUE' : 'FALSE',
      a.active === false ? 'FALSE' : 'TRUE',
      String(a.sessionVersion || 1),
      a.updatedAt || nowIso,
    ]
  })
  replaceSheetRows_(
    ss.getSheetByName(SHEET_NAMES.ACCOUNTS),
    HEADERS.Accounts,
    accountRows,
  )

  SpreadsheetApp.flush()
  return nowIso
}
