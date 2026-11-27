花蓮 腹膜透析作業平台－網頁原型 交付說明
==========================================

一、這是什麼
  腹膜透析作業平台的「介面設計原型」，共 31 個頁面，可直接用瀏覽器開啟、點選換頁與操作。
  畫面、欄位、流程與醫護需求已確認；畫面中的病人、病歷號、護理師、數值皆為虛構示範資料。
  本原型「沒有後端、沒有資料庫」，在頁面上輸入或按存檔的內容，重新整理後就會消失。

二、部署方式
  1. 將整個資料夾（含 assets 子資料夾）放到任一靜態網站目錄（IIS、Apache、Nginx 皆可），
     或直接在電腦上雙擊 index.html 開啟。
  2. 不需要安裝任何套件、不需要編譯、不需要資料庫。
  3. 建議瀏覽器：Microsoft Edge / Google Chrome 最新版。

三、檔案結構
  index.html          頁面總覽（全部頁面清單，從這裡進入）
  Main.html           首頁：病人排程
  其他 *.html         各功能頁，一頁一個檔案，頁面之間以一般超連結互連
  assets/dc-lite.js   共用的小型畫面引擎（約 200 行原生 JavaScript，無外部相依）

  頁面對照：
  入口          Main 病人排程｜MyPatients 我的病人｜Announce 透析公告
  護理作業      Patient 臨床護理評估｜NursingNote 護理紀錄(DART)｜Education 衛教寶典
                ExchangeEval 換液技術評估｜DressingEval 換藥技術評估｜Prescription 透析處方
                Anemia EPO、鐵劑｜Catheter 植管紀錄｜Handover 特殊交班｜Events 病患異動／要事記錄
                Profile 個人資料｜Visit 訪視紀錄
  醫師看診      DoctorNote 醫師記錄
  檢驗檢查      Labs 血液血清檢驗｜Exams 特殊檢查報告｜Surveillance 感染途徑監控
  品質評估      Quality 護理計畫｜Infection 導管併發症｜Complication 腹膜透析併發症
                PET 腹膜功能評估｜Adequacy 24 小時透析量評估
  醫療批價      Billing CAPD｜BillingAPD APD｜BillingSupply 一般醫材｜BillingSelf 自費品項｜BillingSDM SDM
  流程圖        Flow 工作流程圖｜VisitFlow 回診流程圖

四、程式結構（給開發人員）
  每個頁面由三部分組成：
  (1) <template id="dc-tpl">：畫面樣板（HTML + inline style）。
      {{ 名稱 }} 代表要填入的資料；data-dc-for 為重複列、data-dc-if 為條件顯示；
      onclick / onchange / oninput="{{函式}}" 為事件。
  (2) class Component：畫面邏輯，renderVals() 回傳畫面需要的資料，示範資料就寫在這裡；
      this.setState() 會更新畫面。
  (3) DC.mount(Component, {...})：啟動頁面。
  正式開發時，可把 renderVals() 裡的示範資料改為呼叫院內 API／HIS 取得，
  或以院內既有框架（React、Vue、ASP.NET 等）依本原型的畫面與欄位重新實作。

五、注意事項
  1. 字型：頁面會向 Google Fonts 載入「Noto Sans TC」。院內網路若無法連外，
     會自動改用電腦內建字型（如微軟正黑體），畫面仍可正常使用；
     如需一致字型，可將字型檔下載後放在伺服器本機引用。
  2. 日期採民國年格式（例：115/11/27）。
  3. 健保碼、點數、藥品劑量、批價金額等為設計時的示範值，正式上線前請依院內資料核對。
  4. 本原型不含登入、權限、資料儲存與稽核紀錄，正式系統需另行設計。
