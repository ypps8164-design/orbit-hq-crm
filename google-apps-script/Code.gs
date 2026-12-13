/**
 * 星軌 ORBIT｜總部客戶管理系統 (HQ CRM) — Google Apps Script Web App 後端 v2
 *
 * 對應 Google Sheets 五個分頁：
 *   1. Leads     — 潛在客戶追蹤漏斗（含最後操作人 updatedBy）
 *   2. Clients   — 正式客戶（開通 SOP、合約帳務、系統維運、最後操作人 updatedBy）
 *   3. Tweaks    — 每月微調紀錄（含最後操作人 updatedBy）
 *   4. Settings  — 系統設定（App 額度上限、內部系統清單、初始化標記）
 *   5. Accounts  — 團隊帳號與雜湊密碼、啟用狀態、版本控管（供跨裝置即時同步）
 *
 * 更新部署方式：
 *   若您先前已部署過舊版 Code.gs，貼上新版後請點選：
 *   「部署」→「管理部署作業」→ 點擊編輯（鉛筆圖示）→ 版本選擇「建立新版本」→「部署」
 *   （網址不變，前端無需重新貼上）
 */

// 選填：設定一組簡易金鑰（留空字串 '' 代表不驗證金鑰；若設定，CRM 前端需填入相同金鑰）
var API_TOKEN = ''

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
 * 使用 Content-Type: text/plain;charset=utf-8 傳送 JSON 字串，避開瀏覽器 CORS Preflight
 * body 格式：{ action: 'save', token?: string, data: CrmData }
 */
function doPost(e) {
  var lock = LockService.getScriptLock()
  try {
    lock.waitLock(15000)

    var rawBody = (e && e.postData && e.postData.contents) || '{}'
    var body = JSON.parse(rawBody)

    if (!verifyToken_(body.token)) {
      return jsonResponse_({ ok: false, error: '金鑰驗證失敗（Unauthorized）' })
    }

    var action = body.action || 'save'
    var ss = SpreadsheetApp.getActiveSpreadsheet()
    ensureAllSheets_(ss)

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
    var expectedHeaders = HEADERS[name]
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, expectedHeaders.length).setValues([expectedHeaders])
      sheet.setFrozenRows(1)
      sheet.getRange(1, 1, 1, expectedHeaders.length).setFontWeight('bold')
    }
  }
}

function getTimeZone_(ss) {
  return ss.getSpreadsheetTimeZone() || 'Asia/Taipei'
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
      businessType: String(r.businessType || '跆拳道道館'),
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
      businessType: String(c.businessType || '跆拳道道館'),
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
  sheet.clearContents()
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
      l.businessType || '跆拳道道館',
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
      c.businessType || '跆拳道道館',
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

  return nowIso
}
