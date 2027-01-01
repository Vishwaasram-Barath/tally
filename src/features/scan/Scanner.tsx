import { useEffect, useRef, useState, type FormEvent } from 'react'

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e']

export function Scanner({ onCode }: { onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const report = useRef(onCode)
  report.current = onCode
  const [camera, setCamera] = useState(false)
  const [error, setError] = useState('')
  const [torch, setTorch] = useState<boolean | null>(null) // null: the camera has no light

  useEffect(() => {
    if (!camera) return
    let stopped = false
    let stop = () => {}
    const found = (code: string) => {
      if (stopped) return
      stopped = true
      stop()
      setCamera(false)
      report.current(code)
    }

    async function start() {
      const constraints = { video: { facingMode: 'environment' } }
      const Detector = (window as any).BarcodeDetector
      if (Detector) {
        const stream = await navigator.mediaDevices.getUserMedia(constraints)
        stop = () => stream.getTracks().forEach((t) => t.stop())
        if (stopped) return stop()
        video.current!.srcObject = stream
        await video.current!.play()
        const detector = new Detector({ formats: FORMATS })
        while (!stopped) {
          const [hit] = await detector.detect(video.current!)
          if (hit) found(hit.rawValue)
          else await new Promise((r) => setTimeout(r, 200))
        }
      } else {
        const { BrowserMultiFormatOneDReader } = await import('@zxing/browser')
        if (stopped) return
        const controls = await new BrowserMultiFormatOneDReader().decodeFromConstraints(constraints, video.current!, (result) => {
          if (result) found(result.getText())
        })
        stop = () => controls.stop()
        if (stopped) stop()
      }
    }

    // The light can only be offered once the camera is running.
    setTorch(null)
    const onPlaying = () => {
      const track = (video.current?.srcObject as MediaStream | null)?.getVideoTracks()[0]
      if ((track?.getCapabilities?.() as { torch?: boolean } | undefined)?.torch) setTorch(false)
    }
    video.current?.addEventListener('playing', onPlaying)

    start().catch((e) => {
      if (stopped) return
      setError(`Camera unavailable: ${e.message}`)
      setCamera(false)
    })
    return () => { stopped = true; stop() }
  }, [camera])

  async function toggleTorch() {
    const track = (video.current?.srcObject as MediaStream | null)?.getVideoTracks()[0]
    try {
      await track?.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] })
      setTorch(!torch)
    } catch { setError('The light could not be switched.') }
  }

  function typed(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const code = String(new FormData(e.currentTarget).get('code')).replace(/\D/g, '')
    if (code) onCode(code)
  }

  return (
    <div className="stack">
      {camera ? (
        <><video ref={video} muted playsInline />
          <div className="row"><button onClick={() => setCamera(false)}>Stop camera</button>{torch != null && <button aria-pressed={torch} onClick={toggleTorch}>{torch ? 'Torch off' : 'Torch on'}</button>}</div></>
      ) : (
        <button className="primary" onClick={() => { setError(''); setCamera(true) }}>Scan with camera</button>
      )}
      {error && <p className="error">{error}</p>}
      <form className="row" onSubmit={typed}>
        <input name="code" inputMode="numeric" aria-label="Barcode number" placeholder="Or type the barcode number" />
        <button>Look up</button>
      </form>
    </div>
  )
}
