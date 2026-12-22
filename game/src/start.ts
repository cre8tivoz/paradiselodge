if (new URLSearchParams(location.search).get('chapter') === '4') {
  document.title = 'The Paradise Lodge • Chapter Four · Mahoney’s'
  document.getElementById('loading')!.firstChild!.textContent =
    'Loading Chapter Four'
  import('./pub/main.ts').catch(() => {
    document.getElementById('loading')!.innerHTML =
      '<a href="">Retry loading Chapter Four</a>'
  })
} else if (new URLSearchParams(location.search).get('chapter') === '3') {
  if (new URLSearchParams(location.search).get('scene') === 'interview') {
    const title = document.getElementById('title')!
    title.style.background = '#090706'
    title.querySelector('article')!.hidden = true
  }
  document.title = 'The Paradise Lodge • Chapter Three'
  document.getElementById('loading')!.firstChild!.textContent =
    'Loading Chapter Three'
  import('./prahran/chase.ts').catch(() => {
    document.getElementById('loading')!.innerHTML =
      '<a href="">Retry loading Chapter Three</a>'
  })
} else if (new URLSearchParams(location.search).get('chapter') === '2') {
  document.title = 'The Paradise Lodge • Chapter Two'
  document.getElementById('loading')!.firstChild!.textContent =
    'Loading Chapter Two'
  import('./cid/station.ts').catch(() => {
    document.getElementById('loading')!.innerHTML =
      '<a href="">Retry loading Chapter Two</a>'
  })
} else void import('./main.ts')
