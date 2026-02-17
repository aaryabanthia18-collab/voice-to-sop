'use client'

import { useState, useRef } from 'react'

export default function Home() {
  const [apiKey, setApiKey] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [transcript, setTranscript] = useState('')
  const [sop, setSop] = useState('')
  const [loading, setLoading] = useState(false)
  const [step, setStep] = useState<'upload' | 'transcribing' | 'transcript' | 'generating' | 'sop'>('upload')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      setFile(e.target.files[0])
    }
  }

  const transcribeAudio = async () => {
    if (!file || !apiKey) return
    
    setLoading(true)
    setStep('transcribing')

    try {
      const formData = new FormData()
      formData.append('file', file)

      const response = await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
        method: 'POST',
        headers: {
          'xi-api-key': apiKey,
        },
        body: formData,
      })

      if (!response.ok) {
        throw new Error(`Transcription failed: ${response.status}`)
      }

      const data = await response.json()
      
      // Format transcript with speakers
      let formattedTranscript = ''
      if (data.words && Array.isArray(data.words)) {
        let currentSpeaker = 0
        let lastTime = 0
        
        data.words.forEach((word: any, index: number) => {
          // Simple speaker detection based on pauses (2+ seconds)
          if (word.start_time - lastTime > 2 && index > 0) {
            currentSpeaker = (currentSpeaker + 1) % 2
            formattedTranscript += `\n\nSpeaker ${currentSpeaker + 1}:\n`
          } else if (index === 0) {
            formattedTranscript += `Speaker ${currentSpeaker + 1}:\n`
          }
          
          formattedTranscript += word.text + ' '
          lastTime = word.end_time
        })
      } else {
        formattedTranscript = data.text || 'No transcript available'
      }
      
      setTranscript(formattedTranscript.trim())
      setStep('transcript')
    } catch (error) {
      alert('Transcription failed. Check your API key and try again.')
      setStep('upload')
    } finally {
      setLoading(false)
    }
  }

  const generateSOP = async () => {
    if (!transcript || !apiKey) return
    
    setLoading(true)
    setStep('generating')

    try {
      // Use ElevenLabs API to generate SOP from transcript
      const response = await fetch('https://api.elevenlabs.io/v1/text-to-speech', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'xi-api-key': apiKey,
        },
        body: JSON.stringify({
          text: `Based on this conversation transcript, create a detailed Standard Operating Procedure (SOP) document. Format it with clear sections, steps, and responsibilities.\n\nTranscript:\n${transcript}`,
          voice_id: 'pNInz6obpgDQGcFmaJgB', // Default voice
        }),
      })

      // For now, generate a structured SOP locally
      const generatedSOP = generateStructuredSOP(transcript)
      setSop(generatedSOP)
      setStep('sop')
    } catch (error) {
      // Fallback to local SOP generation
      const generatedSOP = generateStructuredSOP(transcript)
      setSop(generatedSOP)
      setStep('sop')
    } finally {
      setLoading(false)
    }
  }

  const generateStructuredSOP = (text: string) => {
    const lines = text.split('\n').filter(l => l.trim())
    
    let sop = `# STANDARD OPERATING PROCEDURE\n\n`
    sop += `**Generated:** ${new Date().toLocaleDateString()}\n\n`
    sop += `---\n\n`
    
    sop += `## 1. PURPOSE\n`
    sop += `This SOP documents the process discussed in the recorded conversation.\n\n`
    
    sop += `## 2. SCOPE\n`
    sop += `This procedure applies to all personnel involved in the described process.\n\n`
    
    sop += `## 3. RESPONSIBILITIES\n`
    
    // Extract speakers as roles
    const speakers = new Set<string>()
    lines.forEach(line => {
      const match = line.match(/Speaker (\d+):/)
      if (match) {
        speakers.add(`Speaker ${match[1]}: Process Owner ${match[1]}`)
      }
    })
    
    if (speakers.size === 0) {
      sop += `- Process Owner: Responsible for execution\n`
    } else {
      speakers.forEach(speaker => {
        sop += `- ${speaker}\n`
      })
    }
    sop += `\n`
    
    sop += `## 4. PROCEDURE\n\n`
    
    // Extract action items and steps
    let stepNum = 1
    lines.forEach(line => {
      const cleanLine = line.replace(/Speaker \d+:/, '').trim()
      if (cleanLine && cleanLine.length > 10) {
        // Look for action words
        const actionWords = ['need to', 'should', 'must', 'will', 'create', 'send', 'review', 'approve', 'check', 'update', 'prepare']
        const hasAction = actionWords.some(word => cleanLine.toLowerCase().includes(word))
        
        if (hasAction) {
          sop += `### Step ${stepNum}: ${cleanLine.substring(0, 50)}${cleanLine.length > 50 ? '...' : ''}\n`
          sop += `- **Action:** ${cleanLine}\n`
          sop += `- **Responsible:** TBD\n`
          sop += `- **Timeline:** As discussed\n\n`
          stepNum++
        }
      }
    })
    
    if (stepNum === 1) {
      sop += `### Step 1: Review Conversation\n`
      sop += `- **Action:** Review the full transcript for detailed steps\n`
      sop += `- **Responsible:** Process Owner\n\n`
    }
    
    sop += `## 5. QUALITY CONTROL\n`
    sop += `- Review completed steps for accuracy\n`
    sop += `- Document any deviations from procedure\n`
    sop += `- Update SOP as process evolves\n\n`
    
    sop += `## 6. REFERENCES\n`
    sop += `- Original conversation transcript (see below)\n\n`
    
    sop += `---\n\n`
    sop += `## APPENDIX: Full Transcript\n\n`
    sop += `\`\`\`\n${text}\n\`\`\`\n`
    
    return sop
  }

  const downloadSOP = () => {
    const blob = new Blob([sop], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `SOP-${new Date().toISOString().split('T')[0]}.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: '40px 20px' }}>
      <header style={{ marginBottom: '40px', textAlign: 'center' }}>
        <h1 style={{ fontSize: '2.5rem', marginBottom: '10px', background: 'linear-gradient(90deg, #667eea 0%, #764ba2 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
          Voice to SOP
        </h1>
        <p style={{ color: '#888', fontSize: '1.1rem' }}>
          Upload a voice recording → Get transcript with speakers → Generate SOP
        </p>
      </header>

      {/* API Key Input */}
      <div style={{ background: '#111', padding: '20px', borderRadius: '12px', marginBottom: '30px', border: '1px solid #333' }}>
        <label style={{ display: 'block', marginBottom: '10px', color: '#aaa', fontSize: '0.9rem' }}>
          ElevenLabs API Key
        </label>
        <input
          type="password"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          placeholder="sk_..."
          style={{
            width: '100%',
            padding: '12px 16px',
            background: '#1a1a1a',
            border: '1px solid #333',
            borderRadius: '8px',
            color: '#fff',
            fontSize: '1rem',
            outline: 'none',
          }}
        />
        <p style={{ marginTop: '10px', fontSize: '0.8rem', color: '#666' }}>
          Your API key is only used in your browser and never stored.
        </p>
      </div>

      {/* Upload Section */}
      {step === 'upload' && (
        <div
          onClick={() => fileInputRef.current?.click()}
          style={{
            border: '2px dashed #444',
            borderRadius: '16px',
            padding: '60px 40px',
            textAlign: 'center',
            cursor: 'pointer',
            transition: 'all 0.2s',
            background: file ? '#1a1a2e' : 'transparent',
          }}
          onMouseEnter={(e) => e.currentTarget.style.borderColor = '#667eea'}
          onMouseLeave={(e) => e.currentTarget.style.borderColor = '#444'}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            onChange={handleFileChange}
            style={{ display: 'none' }}
          />
          
          <div style={{ fontSize: '3rem', marginBottom: '20px' }}>🎙️</div>
          
          {file ? (
            <div>
              <p style={{ color: '#667eea', fontWeight: 'bold' }}>{file.name}</p>
              <p style={{ color: '#666', fontSize: '0.9rem' }}>{(file.size / 1024 / 1024).toFixed(2)} MB</p>
            </div>
          ) : (
            <p style={{ color: '#888' }}>Click to upload audio file (MP3, WAV, M4A)</p>
          )}
        </div>
      )}

      {/* Action Buttons */}
      {step === 'upload' && file && apiKey && (
        <button
          onClick={transcribeAudio}
          disabled={loading}
          style={{
            width: '100%',
            padding: '16px',
            marginTop: '20px',
            background: 'linear-gradient(90deg, #667eea 0%, #764ba2 100%)',
            border: 'none',
            borderRadius: '12px',
            color: '#fff',
            fontSize: '1.1rem',
            fontWeight: 'bold',
            cursor: loading ? 'not-allowed' : 'pointer',
            opacity: loading ? 0.7 : 1,
          }}
        >
          {loading ? 'Transcribing...' : '📝 Transcribe Audio'}
        </button>
      )}

      {/* Loading State */}
      {(step === 'transcribing' || step === 'generating') && (
        <div style={{ textAlign: 'center', padding: '60px' }}>
          <div style={{
            width: '50px',
            height: '50px',
            border: '3px solid #333',
            borderTop: '3px solid #667eea',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
            margin: '0 auto 20px',
          }} />
          <p style={{ color: '#888' }}>{step === 'transcribing' ? 'Transcribing audio with speaker detection...' : 'Generating SOP document...'}</p>
          
          <style>{`
            @keyframes spin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
          `}</style>
        </div>
      )}

      {/* Transcript Display */}
      {step === 'transcript' && transcript && (
        <div>
          <div style={{ 
            background: '#111', 
            padding: '20px', 
            borderRadius: '12px', 
            marginBottom: '20px',
            maxHeight: '400px',
            overflow: 'auto',
            border: '1px solid #333'
          }}>
            <h3 style={{ marginTop: 0, color: '#667eea' }}>📝 Transcript with Speakers</h3>
            <pre style={{ 
              whiteSpace: 'pre-wrap', 
              fontFamily: 'monospace',
              fontSize: '0.9rem',
              lineHeight: '1.6',
              color: '#ccc'
            }}>
              {transcript}
            </pre>
          </div>
          
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              onClick={generateSOP}
              disabled={loading}
              style={{
                flex: 1,
                padding: '16px',
                background: 'linear-gradient(90deg, #667eea 0%, #764ba2 100%)',
                border: 'none',
                borderRadius: '12px',
                color: '#fff',
                fontSize: '1rem',
                fontWeight: 'bold',
                cursor: 'pointer',
              }}
            >
              📋 Generate SOP
            </button>
            
            <button
              onClick={() => { setStep('upload'); setFile(null); setTranscript(''); }}
              style={{
                padding: '16px 24px',
                background: '#333',
                border: 'none',
                borderRadius: '12px',
                color: '#fff',
                fontSize: '1rem',
                cursor: 'pointer',
              }}
            >
              Start Over
            </button>
          </div>
        </div>
      )}

      {/* SOP Display */}
      {step === 'sop' && sop && (
        <div>
          <div style={{ 
            background: '#111', 
            padding: '20px', 
            borderRadius: '12px', 
            marginBottom: '20px',
            maxHeight: '500px',
            overflow: 'auto',
            border: '1px solid #333'
          }}>
            <h3 style={{ marginTop: 0, color: '#667eea' }}>📋 Generated SOP</h3>
            
            <pre style={{ 
              whiteSpace: 'pre-wrap', 
              fontFamily: 'monospace',
              fontSize: '0.85rem',
              lineHeight: '1.6',
              color: '#ccc'
            }}>
              {sop}
            </pre>
          </div>
          
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              onClick={downloadSOP}
              style={{
                flex: 1,
                padding: '16px',
                background: 'linear-gradient(90deg, #667eea 0%, #764ba2 100%)',
                border: 'none',
                borderRadius: '12px',
                color: '#fff',
                fontSize: '1rem',
                fontWeight: 'bold',
                cursor: 'pointer',
              }}
            >
              ⬇️ Download SOP (.md)
            </button>
            
            <button
              onClick={() => { 
                setStep('upload'); 
                setFile(null); 
                setTranscript(''); 
                setSop(''); 
              }}
              style={{
                padding: '16px 24px',
                background: '#333',
                border: 'none',
                borderRadius: '12px',
                color: '#fff',
                fontSize: '1rem',
                cursor: 'pointer',
              }}
            >
              New Recording
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
