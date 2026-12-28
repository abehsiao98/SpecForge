// 假資料：每一頁都讀這一份，換頁之後還在，改了這一份就從頭開始
const samples = [
  { id: 3, title: '預約牙醫', due: '', done: false },
  { id: 2, title: '繳電話費', due: '2026-12-31', done: true },
  { id: 1, title: '買牛奶', due: '', done: false },
]

if (sessionStorage.getItem('samples') !== JSON.stringify(samples)) {
  sessionStorage.clear()
  sessionStorage.setItem('samples', JSON.stringify(samples))
}

const load = (key, fallback) => JSON.parse(sessionStorage.getItem(key)) ?? fallback
const save = (key, value) => sessionStorage.setItem(key, JSON.stringify(value))
