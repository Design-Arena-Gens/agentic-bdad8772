'use client'

import { useState, useRef, useEffect } from 'react'
import { Mic, MicOff, Upload, Download, FileSpreadsheet, Sparkles } from 'lucide-react'
import * as XLSX from 'xlsx'

interface Message {
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
}

interface ProductData {
  [key: string]: string | number
}

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([])
  const [isListening, setIsListening] = useState(false)
  const [inputText, setInputText] = useState('')
  const [isProcessing, setIsProcessing] = useState(false)
  const [catalogData, setCatalogData] = useState<ProductData[]>([])
  const [referenceData, setReferenceData] = useState<string>('')
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const recognitionRef = useRef<any>(null)

  useEffect(() => {
    if (typeof window !== 'undefined' && 'webkitSpeechRecognition' in window) {
      const SpeechRecognition = (window as any).webkitSpeechRecognition
      recognitionRef.current = new SpeechRecognition()
      recognitionRef.current.continuous = false
      recognitionRef.current.interimResults = false
      recognitionRef.current.lang = 'en-US'

      recognitionRef.current.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript
        setInputText(transcript)
        handleSendMessage(transcript)
      }

      recognitionRef.current.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error)
        setIsListening(false)
      }

      recognitionRef.current.onend = () => {
        setIsListening(false)
      }
    }
  }, [])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const toggleListening = () => {
    if (!recognitionRef.current) {
      alert('Speech recognition is not supported in your browser. Please use Chrome or Edge.')
      return
    }

    if (isListening) {
      recognitionRef.current.stop()
      setIsListening(false)
    } else {
      recognitionRef.current.start()
      setIsListening(true)
    }
  }

  const handleSendMessage = async (text?: string) => {
    const messageText = text || inputText
    if (!messageText.trim()) return

    const userMessage: Message = {
      role: 'user',
      content: messageText,
      timestamp: new Date()
    }

    setMessages(prev => [...prev, userMessage])
    setInputText('')
    setIsProcessing(true)

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: messageText,
          catalogData,
          referenceData
        })
      })

      const data = await response.json()

      const assistantMessage: Message = {
        role: 'assistant',
        content: data.response,
        timestamp: new Date()
      }

      setMessages(prev => [...prev, assistantMessage])

      if (data.updatedCatalog) {
        setCatalogData(data.updatedCatalog)
      }

      // Speak the response
      if ('speechSynthesis' in window) {
        const utterance = new SpeechSynthesisUtterance(data.response)
        utterance.rate = 1.1
        utterance.pitch = 1.0
        utterance.volume = 1.0
        window.speechSynthesis.speak(utterance)
      }
    } catch (error) {
      console.error('Error:', error)
      const errorMessage: Message = {
        role: 'assistant',
        content: 'I apologize, but I encountered an error processing your request.',
        timestamp: new Date()
      }
      setMessages(prev => [...prev, errorMessage])
    } finally {
      setIsProcessing(false)
    }
  }

  const handleCatalogUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (event) => {
      const data = event.target?.result
      const workbook = XLSX.read(data, { type: 'binary' })
      const sheetName = workbook.SheetNames[0]
      const sheet = workbook.Sheets[sheetName]
      const jsonData = XLSX.utils.sheet_to_json(sheet) as ProductData[]
      setCatalogData(jsonData)

      setMessages(prev => [...prev, {
        role: 'assistant',
        content: `Catalog loaded successfully! I can see ${jsonData.length} products. You can now provide reference data or ask me to fill in the catalog.`,
        timestamp: new Date()
      }])
    }
    reader.readAsBinaryString(file)
  }

  const handleReferenceUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (event) => {
      const text = event.target?.result as string
      setReferenceData(text)

      setMessages(prev => [...prev, {
        role: 'assistant',
        content: 'Reference data uploaded successfully! I can now use this information to fill your catalog sheet.',
        timestamp: new Date()
      }])
    }
    reader.readAsText(file)
  }

  const downloadCatalog = () => {
    if (catalogData.length === 0) {
      alert('No catalog data to download')
      return
    }

    const worksheet = XLSX.utils.json_to_sheet(catalogData)
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Catalog')
    XLSX.writeFile(workbook, `catalog_updated_${Date.now()}.xlsx`)

    setMessages(prev => [...prev, {
      role: 'assistant',
      content: 'Catalog downloaded successfully!',
      timestamp: new Date()
    }])
  }

  return (
    <main className="min-h-screen p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-3 mb-4">
            <Sparkles className="w-10 h-10 text-jarvis-blue" />
            <h1 className="text-5xl font-bold bg-gradient-to-r from-jarvis-blue to-blue-400 bg-clip-text text-transparent">
              JARVIS
            </h1>
          </div>
          <p className="text-gray-400">Your Personal AI Assistant for E-Commerce & Daily Tasks</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Control Panel */}
          <div className="lg:col-span-1 space-y-4">
            <div className="bg-jarvis-dark border border-jarvis-blue/30 rounded-lg p-6">
              <h2 className="text-xl font-semibold mb-4 text-jarvis-blue">Controls</h2>

              <button
                onClick={toggleListening}
                className={`w-full py-4 rounded-lg flex items-center justify-center gap-3 font-semibold transition-all ${
                  isListening
                    ? 'bg-red-600 hover:bg-red-700 pulse-glow'
                    : 'bg-jarvis-blue hover:bg-blue-500 glow-effect'
                }`}
              >
                {isListening ? (
                  <>
                    <MicOff className="w-5 h-5" />
                    Stop Listening
                  </>
                ) : (
                  <>
                    <Mic className="w-5 h-5" />
                    Start Voice
                  </>
                )}
              </button>
            </div>

            <div className="bg-jarvis-dark border border-jarvis-blue/30 rounded-lg p-6">
              <h2 className="text-xl font-semibold mb-4 text-jarvis-blue">Catalog Management</h2>

              <div className="space-y-3">
                <label className="block">
                  <div className="flex items-center justify-center gap-2 py-3 px-4 bg-blue-900/50 hover:bg-blue-900/70 rounded-lg cursor-pointer transition-all border border-blue-500/30">
                    <Upload className="w-4 h-4" />
                    <span className="text-sm">Upload Catalog Sheet</span>
                  </div>
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleCatalogUpload}
                    className="hidden"
                  />
                </label>

                <label className="block">
                  <div className="flex items-center justify-center gap-2 py-3 px-4 bg-green-900/50 hover:bg-green-900/70 rounded-lg cursor-pointer transition-all border border-green-500/30">
                    <FileSpreadsheet className="w-4 h-4" />
                    <span className="text-sm">Upload Reference Data</span>
                  </div>
                  <input
                    type="file"
                    accept=".txt,.csv,.xlsx,.xls"
                    onChange={handleReferenceUpload}
                    className="hidden"
                  />
                </label>

                <button
                  onClick={downloadCatalog}
                  disabled={catalogData.length === 0}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-purple-900/50 hover:bg-purple-900/70 disabled:bg-gray-700 disabled:cursor-not-allowed rounded-lg transition-all border border-purple-500/30"
                >
                  <Download className="w-4 h-4" />
                  <span className="text-sm">Download Catalog</span>
                </button>
              </div>

              {catalogData.length > 0 && (
                <div className="mt-4 p-3 bg-green-900/20 border border-green-500/30 rounded text-sm">
                  <p className="text-green-400">✓ {catalogData.length} products loaded</p>
                </div>
              )}
            </div>
          </div>

          {/* Chat Interface */}
          <div className="lg:col-span-2 bg-jarvis-dark border border-jarvis-blue/30 rounded-lg flex flex-col h-[600px]">
            <div className="p-4 border-b border-jarvis-blue/30">
              <h2 className="text-xl font-semibold text-jarvis-blue">Chat with JARVIS</h2>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.length === 0 && (
                <div className="text-center text-gray-400 mt-20">
                  <Sparkles className="w-16 h-16 mx-auto mb-4 text-jarvis-blue opacity-50" />
                  <p className="text-lg">Hello! I'm JARVIS, your personal AI assistant.</p>
                  <p className="text-sm mt-2">I can help you with:</p>
                  <ul className="text-sm mt-2 space-y-1">
                    <li>• Managing your e-commerce listings (Amazon, Flipkart, Meesho, Myntra)</li>
                    <li>• Filling catalog sheets with product data</li>
                    <li>• Daily task management</li>
                    <li>• Answering questions and providing assistance</li>
                  </ul>
                </div>
              )}

              {messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[80%] p-4 rounded-lg ${
                      msg.role === 'user'
                        ? 'bg-jarvis-blue text-black'
                        : 'bg-gray-800 text-white border border-jarvis-blue/30'
                    }`}
                  >
                    <p className="text-sm">{msg.content}</p>
                    <p className="text-xs opacity-60 mt-2">
                      {msg.timestamp.toLocaleTimeString()}
                    </p>
                  </div>
                </div>
              ))}

              {isProcessing && (
                <div className="flex justify-start">
                  <div className="bg-gray-800 p-4 rounded-lg border border-jarvis-blue/30">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 bg-jarvis-blue rounded-full animate-bounce"></div>
                      <div className="w-2 h-2 bg-jarvis-blue rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                      <div className="w-2 h-2 bg-jarvis-blue rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                    </div>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            <div className="p-4 border-t border-jarvis-blue/30">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                  placeholder="Type your message or use voice..."
                  className="flex-1 bg-gray-800 border border-jarvis-blue/30 rounded-lg px-4 py-3 focus:outline-none focus:border-jarvis-blue"
                  disabled={isProcessing}
                />
                <button
                  onClick={() => handleSendMessage()}
                  disabled={isProcessing || !inputText.trim()}
                  className="px-6 py-3 bg-jarvis-blue hover:bg-blue-500 disabled:bg-gray-600 disabled:cursor-not-allowed rounded-lg font-semibold text-black transition-all"
                >
                  Send
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}
