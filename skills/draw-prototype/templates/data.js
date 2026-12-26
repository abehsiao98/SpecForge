// 假資料：每一頁都讀這一份，換頁之後還在，改了這一份就從頭開始
const samples = {{fake_data}}

if (sessionStorage.getItem('samples') !== JSON.stringify(samples)) {
  sessionStorage.clear()
  sessionStorage.setItem('samples', JSON.stringify(samples))
}

const load = (key, fallback) => JSON.parse(sessionStorage.getItem(key)) ?? fallback
const save = (key, value) => sessionStorage.setItem(key, JSON.stringify(value))
