import { journeys } from '../behaviour/steps.ts'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'

import { resetServerStanding } from 'kehikot-module-protocol/client'

import { App } from '../src/app.tsx'

import { Code } from '../src/view/code.tsx'
import { room } from '../src/view/room.ts'
import { Binary, EmptyFile, Folder, NoPassage, Trouble } from '../src/view/screens.tsx'

const { journey, runJourneys } = journeys('render.test.tsx.feature')

/**
 * What is actually on screen, in the real components.
 *
 * The words are the thing being asserted. Every screen in this module is one
 * short sentence that has to distinguish itself from five other short sentences,
 * and the failure they exist to prevent is a reader concluding the wrong one of
 * six quite different things from an empty box. A test that checked for a
 * `data-testid` and not for what it says would pass while the sentence said
 * something else.
 */

const NARROW = room({ width: 220, height: 300 }, 3)
const PANE = room({ width: 460, height: 360 }, 3)

describe('the screens are different sentences', () => {
  test('no passage is a different fact from no project, and says what to do without naming another module', () => {
    render(<NoPassage />)
    const text = screen.getByTestId('no-passage').textContent ?? ''
    expect(text).toContain('Press one anywhere on the canvas')
    expect(text).not.toContain('Explorer')
    expect(text.length).toBeLessThan(70)
    cleanup()
  })

  test('a folder says it is a folder rather than failing', () => {
    render(<Folder />)
    expect(screen.getByTestId('folder').textContent).toContain('folder, not a file')
    cleanup()
  })

  journey('I open a binary file', 'I see its size', function* () {
    render(<Binary size={2_400_000} looks="an image" />)
    const text = screen.getByTestId('binary').textContent ?? ''
    yield
    expect(text).toContain('Not text')
    expect(text).toContain('2.3 MB')
    expect(text).toContain('looks like an image')
    cleanup()
  })

  test('a binary file with no recognisable extension claims nothing about what it is', () => {
    render(<Binary size={99} looks={null} />)
    expect(screen.getByTestId('binary').textContent).toBe('Not text — 99 B.')
    cleanup()
  })

  test('an empty file is its own sentence, because zero bytes and a failed read look identical', () => {
    render(<EmptyFile />)
    expect(screen.getByTestId('empty').textContent).toContain('empty')
    cleanup()
  })

  test('trouble prints the server’s own sentence without rewording it', () => {
    render(<Trouble said="That file is not somewhere this app can look." />)
    expect(screen.getByTestId('trouble').textContent).toBe('That file is not somewhere this app can look.')
    cleanup()
  })

  test('every screen fits in a short sentence', () => {
    /* The standing complaint about these modules is that they say too much in a
       narrow column. This is that complaint as a test. */
    for (const element of [<NoPassage key="b" />, <Folder key="c" />, <EmptyFile key="d" />]) {
      render(element)
      expect((document.body.textContent ?? '').length).toBeLessThan(80)
      cleanup()
    }
  })
})

describe('the code', () => {
  const text = 'const a = 1\nconst b = 2\nconst c = 3'

  test('every line of the file is drawn', () => {
    render(<Code text={text} language="typescript" firstLine={1} mark={null} room={PANE} />)
    expect(screen.getAllByTestId('line')).toHaveLength(3)
    cleanup()
  })

  test('the lines say what the file says', () => {
    render(<Code text={text} language="typescript" firstLine={1} mark={null} room={PANE} />)
    const rows = screen.getAllByTestId('line')
    /*
     * The code is read out of the `<code>` element rather than off the row,
     * because the row also holds the gutter — and the gap between the number and
     * the code is PADDING rather than a character.
     *
     * That is not an accident of this test. A space in the markup would land in
     * a copied selection, and somebody copying four lines out of this container
     * to paste into a shell would get four lines with a number and a space in
     * front of each. The gutter is `select-none` for the same reason.
     */
    const code = rows.map((row) => row.querySelector('code')?.textContent ?? '')
    expect(code[0]).toBe('const a = 1')
    expect(code[2]).toBe('const c = 3')
    expect(rows[0]!.textContent).toContain('1')
    cleanup()
  })

  test('there is no gutter at 220 wide, and the code is unchanged without it', () => {
    render(<Code text={text} language="typescript" firstLine={1} mark={null} room={NARROW} />)
    expect(screen.getAllByTestId('line')[0]!.textContent).toBe('const a = 1')
    cleanup()
  })

  test('line numbers are the file’s, not the screen’s', () => {
    render(<Code text={text} language={null} firstLine={4_012} mark={null} room={PANE} />)
    expect(screen.getAllByTestId('line').map((line) => line.dataset.line)).toEqual(['4012', '4013', '4014'])
    cleanup()
  })

  journey('I select a range', 'only its line is marked', function* () {
    const from = text.indexOf('const b')
    render(<Code text={text} language="typescript" firstLine={1} mark={{ from, to: from + 11 }} room={PANE} />)
    const marked = screen.getAllByTestId('line').filter((line) => line.dataset.marked === 'yes')
    yield
    expect(marked).toHaveLength(1)
    expect(marked[0]!.dataset.line).toBe('2')
    cleanup()
  })

  test('the marked text carries the highlight class and the syntax class at once', () => {
    const from = text.indexOf('a = 1')
    render(<Code text={text} language="typescript" firstLine={1} mark={{ from, to: from + 1 }} room={PANE} />)
    const highlighted = [...document.querySelectorAll('.bg-mark')]
    expect(highlighted.length).toBeGreaterThan(0)
    expect(highlighted.map((one) => one.textContent).join('')).toBe('a')
    cleanup()
  })

  test('the whole file is still readable when a range is highlighted', () => {
    /* The invariant that matters most: cutting spans for a highlight must not
       lose or duplicate a character of somebody's file. */
    render(<Code text={text} language="typescript" firstLine={1} mark={{ from: 3, to: 20 }} room={PANE} />)
    const rebuilt = screen
      .getAllByTestId('line')
      .map((line) => line.querySelector('code')?.textContent)
      .join('\n')
    expect(rebuilt).toBe(text)
    cleanup()
  })

  journey('I open source code', 'recognized languages receive syntax highlighting', function* () {
    render(<Code text={text} language="typescript" firstLine={1} mark={null} room={NARROW} />)
    yield
    expect(document.querySelectorAll('[class*="hljs-"]').length).toBeGreaterThan(0)
    cleanup()

    render(<Code text={text} language={null} firstLine={1} mark={null} room={NARROW} />)
    expect(document.querySelectorAll('[class*="hljs-"]').length).toBe(0)
    cleanup()
  })

  test('an empty line still occupies one', () => {
    render(<Code text={'a\n\nb'} language={null} firstLine={1} mark={null} room={NARROW} />)
    expect(screen.getAllByTestId('line')).toHaveLength(3)
    cleanup()
  })

  test('a very long line wraps rather than being given anywhere to scroll to', () => {
    /* The rule the whole layout is arranged around. `overflow-wrap: anywhere`
       rather than a named utility, because a class that silently does not exist
       produces exactly the overflow it was added to prevent. */
    render(<Code text={'x'.repeat(5_000)} language={null} firstLine={1} mark={null} room={NARROW} />)
    const code = document.querySelector('code')!
    expect(code.className).toContain('whitespace-pre-wrap')
    expect(code.className).toContain('[overflow-wrap:anywhere]')
    cleanup()
  })
})

/*
 * The moments this page has no file to draw, each as the protocol's one shared cover. Driven
 * through `App` itself — a greeting posted to the window, `fetch` stood in for — because which
 * cover is in front is a decision `App` makes, and a server that did not answer used to be a red
 * sentence in place of the file.
 */
describe('the not-ready moments, each as the one shared cover', () => {
  const realFetch = globalThis.fetch
  let down = false
  let refuse: string | null = null
  let asked: string[] = []
  const file = { ok: true, kind: 'text', path: '/tmp/p/a.ts', size: 11, read: 11, at: 0, text: 'const a = 1', firstLine: 1, whole: true, mark: null, markLost: false, language: null }
  const passage = { path: '/tmp/p/a.ts', page: null, from: null, to: null, quoted: '', section: null }
  const context = (over: Record<string, unknown>) => ({ epic: null, theme: 'dark', ...over })
  const post = async (message: Record<string, unknown>) => {
    await act(async () => {
      window.postMessage({ protocol: 2, ...message }, '*')
      await new Promise((resolve) => setTimeout(resolve, 30))
    })
  }
  const greet = (over: Record<string, unknown>) => post({ type: 'kehikot.hello', session: 's', state: null, context: context(over) })
  const cover = () => document.querySelector('[data-cover]')
  const settle = (ms: number) => act(async () => void (await new Promise((resolve) => setTimeout(resolve, ms))))

  beforeEach(() => {
    down = false
    refuse = null
    asked = []
    resetServerStanding()
    globalThis.fetch = (async (url: unknown) => {
      asked.push(String(url))
      if (down) throw new TypeError('Load failed')
      if (refuse) return new Response(JSON.stringify({ ok: false, error: refuse }), { status: 404 })
      return new Response(JSON.stringify(file), { status: 200 })
    }) as unknown as typeof fetch
  })
  afterEach(() => {
    cleanup()
    globalThis.fetch = realFetch
    document.documentElement.className = ''
  })

  test('before anything has greeted the page it is waiting — never "no project" — and then unhosted', async () => {
    render(<App />)
    await settle(30)
    expect(cover()?.getAttribute('data-cover')).toBe('waiting')
    expect(document.body.textContent).toContain('Waiting for Kehikot…')
    expect(document.body.textContent).not.toContain('No project')
    await settle(800)
    expect(cover()?.getAttribute('data-cover')).toBe('unhosted')
    expect(document.body.textContent).toContain('Nothing is framing this page — open File Viewer in Kehikot.')
    /* No path box and nothing to press: this viewer shows what the canvas points at and nothing else. */
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(within(cover() as HTMLElement).queryAllByRole('button')).toHaveLength(0)
    expect(asked).toHaveLength(0)
  })

  test('hosted with no project: no project, in the host’s theme', async () => {
    render(<App />)
    await greet({ project: null, projectPath: null })
    expect(cover()?.getAttribute('data-cover')).toBe('no-project')
    expect(document.body.textContent).toContain('No project is open — open one in Kehikot.')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(asked).toHaveLength(0)
  })

  test('a project and no passage is this module’s own sentence, not a cover, and nothing is read', async () => {
    render(<App />)
    await greet({ project: 'p', projectPath: '/tmp/p', theme: 'light' })
    expect(cover()).toBeNull()
    expect(screen.getByTestId('no-passage').textContent).toContain('Nothing is pointing at a file yet')
    expect(document.documentElement.classList.contains('light')).toBe(true)
    expect(asked).toHaveLength(0)
  })

  journey('I point the canvas at a passage', 'the viewer reads the project-relative path', async function* () {
    render(<App />)
    await greet({ project: 'p', projectPath: '/tmp/p', passage })
    yield
    expect(cover()).toBeNull()
    expect(asked).toEqual(['/api/source?projectPath=%2Ftmp%2Fp&path=%2Ftmp%2Fp%2Fa.ts'])
    /* The host rebroadcasts a fresh, identical passage object every couple of seconds. */
    await post({ type: 'kehikot.context', ...context({ project: 'p', projectPath: '/tmp/p', passage: { ...passage } }) })
    await post({ type: 'kehikot.context', ...context({ project: 'p', projectPath: '/tmp/p', passage: { ...passage } }) })
    expect(asked).toHaveLength(1)
  })

  journey('I retry after losing the server', 'the viewer reads again', async function* () {
    down = true
    render(<App />)
    await greet({ project: 'p', projectPath: '/tmp/p', passage })
    yield
    expect(cover()?.getAttribute('data-cover')).toBe('down')
    expect(document.body.textContent).toContain('File Viewer’s own server is not answering.')
    /* Not the red sentence: nothing is wrong with the file, and nothing has been said about it. */
    expect(screen.queryByTestId('trouble')).toBeNull()
    down = false
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
      await new Promise((resolve) => setTimeout(resolve, 30))
    })
    expect(asked).toHaveLength(2)
    expect(asked[1]).toBe(asked[0])
    expect(cover()).toBeNull()
  })

  test('a server that stops under an open file covers it without unmounting it', async () => {
    render(<App />)
    await greet({ project: 'p', projectPath: '/tmp/p', passage })
    const scroller = screen.getByTestId('scroller')
    down = true
    await post({ type: 'kehikot.context', ...context({ project: 'p', projectPath: '/tmp/p', passage: { ...passage, path: '/tmp/p/b.ts' } }) })
    expect(cover()?.getAttribute('data-cover')).toBe('down')
    /* The same element, hidden: the file that was open is still there under the cover. */
    expect(screen.getByTestId('scroller')).toBe(scroller)
    expect(scroller.closest('[hidden]')).not.toBeNull()
  })

  /* 2.70.0: the host holds its cover until the page says it is drawn. Said once, after the first
     answer is on screen, and not while the file is still being read. */
  const drawnSaid = () => {
    const said: number[] = []
    const hear = (event: MessageEvent) => {
      if (event.data?.type === 'kehikot.drawn') said.push(1)
    }
    window.addEventListener('message', hear)
    return { said, stop: () => window.removeEventListener('message', hear) }
  }

  test('says it is drawn once, when the file is on screen, and the code is the scroller the host keeps', async () => {
    let release: () => void = () => {}
    const gate = new Promise<void>((resolve) => (release = resolve))
    const served = globalThis.fetch
    globalThis.fetch = (async (url: unknown) => {
      await gate
      return served(url as string)
    }) as unknown as typeof fetch
    const heard = drawnSaid()
    try {
      render(<App />)
      await greet({ project: 'p', projectPath: '/tmp/p', passage })
      await settle(30)
      /* Still reading: the host's cover stands in, and nothing is said. */
      expect(heard.said).toHaveLength(0)
      await act(async () => {
        release()
        await new Promise((resolve) => setTimeout(resolve, 30))
      })
      expect(screen.getAllByTestId('line')).toHaveLength(1)
      await settle(30)
      expect(heard.said).toHaveLength(1)
      expect(screen.getByTestId('scroller').hasAttribute('data-kehikot-scroll')).toBe(true)
      /* Another context, another file: said once, not again. */
      await post({ type: 'kehikot.context', ...context({ project: 'p', projectPath: '/tmp/p', passage: { ...passage, path: '/tmp/p/b.ts' } }) })
      await settle(30)
      expect(heard.said).toHaveLength(1)
    } finally {
      heard.stop()
    }
  })

  test('a sentence is an answer too: no passage says it is drawn', async () => {
    const heard = drawnSaid()
    try {
      render(<App />)
      await greet({ project: 'p', projectPath: '/tmp/p' })
      await settle(30)
      expect(screen.getByTestId('no-passage')).toBeTruthy()
      expect(heard.said).toHaveLength(1)
    } finally {
      heard.stop()
    }
  })

  test('a host that does not draw the footer is sent none', async () => {
    const footers: unknown[] = []
    const hear = (event: MessageEvent) => {
      if (event.data?.type === 'kehikot.footer') footers.push(event.data.items)
    }
    window.addEventListener('message', hear)
    try {
      render(<App />)
      await greet({ project: 'p', projectPath: '/tmp/p', passage })
      await settle(30)
      expect(footers).toHaveLength(0)
    } finally {
      window.removeEventListener('message', hear)
    }
  })

  test('a host that draws the footer gets the file’s name there, and the page draws no strip of its own', async () => {
    const footers: unknown[] = []
    const hear = (event: MessageEvent) => {
      if (event.data?.type === 'kehikot.footer') footers.push(event.data.items)
    }
    window.addEventListener('message', hear)
    try {
      render(<App />)
      await post({ type: 'kehikot.hello', session: 's', state: null, footer: true, context: context({ project: 'p', projectPath: '/tmp/p', passage }) })
      await settle(30)
      expect(footers.at(-1)).toEqual([expect.objectContaining({ kind: 'text', id: 'file', text: 'a.ts' })])
      expect(screen.queryByTestId('name')).toBeNull()
      expect(screen.getByTestId('scroller')).toBeDefined()
    } finally {
      window.removeEventListener('message', hear)
    }
  })

  describe('with parts picked in the host’s bar', () => {
    const DIR = '/tmp/p/.kehikot/paper/thesis'
    const pointed = { ...passage, path: `${DIR}/chapters/3_methods.tex` }
    const part = (id: string, heading: string, picked: boolean, files: string[]) => ({ id, heading, refs: [], picked, files })
    const parts = (...picked: string[]) => [
      part('methods', 'Methods', picked.includes('methods'), ['chapters/3_methods.tex']),
      part('results', 'Results', picked.includes('results'), ['chapters/4_results.tex']),
    ]
    const said = (picked: string[], at = pointed) =>
      post({ type: 'kehikot.context', ...context({ epic: 'thesis', project: 'p', projectPath: '/tmp/p', passage: at, parts: parts(...picked) }) })

    /* A pane with room for its header, which is where this is said: happy-dom lays nothing out and measures 0. */
    const sized = { width: Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth'), height: Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight') }
    beforeEach(() => {
      Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 460 })
      Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 360 })
    })
    afterEach(() => {
      for (const [key, was] of [['clientWidth', sized.width], ['clientHeight', sized.height]] as const) {
        if (was) Object.defineProperty(HTMLElement.prototype, key, was)
        else delete (HTMLElement.prototype as unknown as Record<string, unknown>)[key]
      }
    })

    beforeEach(() => {
      const served = globalThis.fetch
      globalThis.fetch = (async (url: unknown) => {
        const answer = await served(url as string)
        const body = (await answer.json()) as Record<string, unknown>
        return new Response(JSON.stringify({ ...body, path: new URL(String(url), 'http://x').searchParams.get('path') }), { status: 200 })
      }) as unknown as typeof fetch
    })

    const name = () => screen.getByTestId('name')

    /** Anything on the page about the pick: there is to be none while the file is drawn. */
    const about = () => name().hasAttribute('data-focus') || /picked part|outside the|One of \d+ files/.test(`${document.body.textContent} ${name().getAttribute('title')}`)

    test('a pick changes nothing on the page: the same file, the same name, the same rows, and nothing said', async () => {
      render(<App />)
      await greet({ epic: 'thesis', project: 'p', projectPath: '/tmp/p', passage: pointed, parts: parts() })
      expect(name().getAttribute('title')).toBe(pointed.path)
      const rows = () => screen.getByTestId('scroller').parentElement!.children.length
      const before = { rows: rows(), html: document.body.innerHTML }

      for (const picked of [['methods'], ['methods', 'results'], []]) {
        await said(picked)
        expect(name().getAttribute('title')).toBe(pointed.path)
        expect(about()).toBe(false)
        expect(rows()).toBe(before.rows)
        expect(document.body.innerHTML).toBe(before.html)
      }
      /* The ticks chose nothing and read nothing: the same one file, asked for once. */
      expect(asked.filter((url) => url.includes('3_methods.tex'))).toHaveLength(1)
    })

    journey('I pick a part without the pointed file', 'the file stays visible', async function* () {
      render(<App />)
      await greet({ epic: 'thesis', project: 'p', projectPath: '/tmp/p', passage: pointed, parts: parts('results') })
      yield
      expect(screen.getByTestId('scroller').textContent).toContain('const a = 1')
      expect(name().className).not.toContain('text-muted-foreground')
      expect(about()).toBe(false)
      expect(screen.queryByTestId('none-in-focus')).toBeNull()
    })

    test('the same from a host that sends a part’s documents', async () => {
      render(<App />)
      const documents = [{ id: 'results', heading: 'Results', refs: [], picked: true, documents: ['.kehikot/paper/thesis/chapters/4_results.tex'], files: [] }]
      await greet({ epic: 'thesis', project: 'p', projectPath: '/tmp/p', passage: pointed, parts: documents })
      expect(screen.getByTestId('scroller').textContent).toContain('const a = 1')
      expect(about()).toBe(false)
    })
  })

  test('a file the server refuses is the server’s own sentence, not a cover', async () => {
    refuse = 'There is nothing there to show inside this project.'
    render(<App />)
    await greet({ project: 'p', projectPath: '/tmp/p', passage })
    expect(cover()).toBeNull()
    expect(screen.getByTestId('trouble').textContent).toBe('There is nothing there to show inside this project.')
  })
})

runJourneys()
