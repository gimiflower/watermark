/**
 * 浮水印製造機：常用設定雲端同步
 * 資料存在你自己的 Google 雲端硬碟資料夾「浮水印製造機同步」（不公開）。
 * 每組同步密碼對應一個檔案；不知道密碼的人讀不到、也改不了你的設定。
 *
 * 安裝：
 * 1. 到 script.google.com 按「新專案」，把這整段貼上（取代原本內容），存檔。
 * 2. 上方函式選「setup」，按「執行」，依畫面授權。
 * 3. 右上「部署」→「新增部署作業」→ 類型「網頁應用程式」
 *    執行身分：我　／　誰可以存取：任何人 → 部署。
 * 4. 複製「網頁應用程式網址」（/exec 結尾），貼到浮水印製造機的「同步網址」。
 */

const FOLDER_NAME = '浮水印製造機同步';
const MAX_CHARS = 8 * 1024 * 1024; // 一組密碼最多約 8 MB
const MAX_FILES = 5;               // 最多 5 組不同密碼，避免被亂塞

function setup() {
  getFolder_();
  Logger.log('完成，可以去部署了。');
}

function doGet() {
  return out_({ ok: true, hello: '浮水印同步' });
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, err: 'bad-json' }); }
  const key = String(req.key || '');
  if (!/^[0-9a-f]{64}$/.test(key)) return out_({ ok: false, err: 'key' });

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return out_({ ok: false, err: 'busy' });
  try {
    const folder = getFolder_();
    const name = 'wm-' + key + '.json';
    const it = folder.getFilesByName(name);
    const file = it.hasNext() ? it.next() : null;

    if (req.action === 'get') {
      return out_({ ok: true, data: file ? JSON.parse(file.getBlob().getDataAsString('UTF-8')) : null });
    }
    if (req.action === 'put') {
      const s = JSON.stringify(req.data || {});
      if (s.length > MAX_CHARS) return out_({ ok: false, err: 'too-big' });
      if (file) {
        file.setContent(s);
      } else {
        let n = 0; const all = folder.getFiles(); while (all.hasNext()) { all.next(); n++; }
        if (n >= MAX_FILES) return out_({ ok: false, err: 'full' });
        folder.createFile(name, s, 'application/json');
      }
      return out_({ ok: true });
    }
    return out_({ ok: false, err: 'action' });
  } catch (err) {
    console.error(err);
    return out_({ ok: false, err: String(err && err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

function getFolder_() {
  const it = DriveApp.getFoldersByName(FOLDER_NAME);
  return it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER_NAME);
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
