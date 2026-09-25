
export function cleanSupportText(text: string): string {
  if (!text) return ''
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/\*\*/g, '')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/#{2,6}\s*/g, '')
    .replace(/^\s*[-*_]{3,}\s*$/gm, '')
    .trim()
}

export function CleanTextDisplay({ text }: { text: string }) {
  const cleaned = cleanSupportText(text)
  const lines = cleaned.split('\n')

  return (
    <div className="space-y-1.5 leading-relaxed">
      {lines.map((line, idx) => {
        const trimmed = line.trim()
        if (!trimmed) {
          return <div key={idx} className="h-1.5" />
        }
        if (trimmed.startsWith('•') || trimmed.startsWith('-')) {
          const content = trimmed.replace(/^[•\-]\s*/, '')
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="text-indigo-500 font-bold shrink-0 mt-0.5">•</span>
              <span>{content}</span>
            </div>
          )
        }
        return <p key={idx}>{trimmed}</p>
      })}
    </div>
  )
}
