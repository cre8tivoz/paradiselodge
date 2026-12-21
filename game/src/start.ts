if (new URLSearchParams(location.search).get('chapter') === '3') {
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
