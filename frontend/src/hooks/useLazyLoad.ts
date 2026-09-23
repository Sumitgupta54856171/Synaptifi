import { useState, useEffect, useRef, useCallback } from 'react'

export interface UseLazyLoadOptions {
  batchSize?: number
  stepSize?: number
  rootMargin?: string
  resetKey?: any
}

export function useLazyLoad<T>(
  items: T[],
  options: UseLazyLoadOptions = {}
) {
  const { batchSize = 15, stepSize = 10, rootMargin = '250px', resetKey } = options
  const [visibleCount, setVisibleCount] = useState<number>(batchSize)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const sentinelRef = useRef<HTMLDivElement | null>(null)

  // Keep references to latest values to avoid stale closures
  const visibleCountRef = useRef(visibleCount)
  visibleCountRef.current = visibleCount

  const itemsLengthRef = useRef(items.length)
  itemsLengthRef.current = items.length

  const isThrottledRef = useRef(false)
  const pendingLoadRef = useRef(false)
  const prevResetKeyRef = useRef(resetKey)

  // Helper to check if sentinel is currently within or near viewport
  const isSentinelInView = useCallback(() => {
    const el = sentinelRef.current
    if (!el) return false
    const rect = el.getBoundingClientRect()
    const windowHeight = window.innerHeight || document.documentElement.clientHeight
    // Detect if sentinel is within viewport or within buffer distance
    return rect.top <= windowHeight + 350 && rect.bottom >= -150
  }, [])

  // Core load more logic with automatic pending queue drain
  const loadMore = useCallback(() => {
    if (visibleCountRef.current >= itemsLengthRef.current) {
      pendingLoadRef.current = false
      return
    }

    if (isThrottledRef.current) {
      pendingLoadRef.current = true
      return
    }

    isThrottledRef.current = true
    setIsLoadingMore(true)

    // Increment visible count smoothly
    setVisibleCount((prev) => {
      const next = Math.min(prev + stepSize, itemsLengthRef.current)
      visibleCountRef.current = next
      return next
    })

    // Snappy cooldown to avoid runaway loops while guaranteeing subsequent triggers
    setTimeout(() => {
      setIsLoadingMore(false)
      isThrottledRef.current = false

      // If a load was requested during throttle, or sentinel is still in view and more items exist:
      if ((pendingLoadRef.current || isSentinelInView()) && visibleCountRef.current < itemsLengthRef.current) {
        pendingLoadRef.current = false
        loadMore()
      }
    }, 150)
  }, [stepSize, isSentinelInView])

  // Load all remaining items immediately
  const loadAll = useCallback(() => {
    setVisibleCount(itemsLengthRef.current)
    visibleCountRef.current = itemsLengthRef.current
    pendingLoadRef.current = false
  }, [])

  // Reset pagination when resetKey explicitly changes (e.g. search or filter changes)
  useEffect(() => {
    if (prevResetKeyRef.current !== resetKey) {
      prevResetKeyRef.current = resetKey
      setVisibleCount(batchSize)
      visibleCountRef.current = batchSize
      isThrottledRef.current = false
      pendingLoadRef.current = false
    }
  }, [resetKey, batchSize])

  // Adjust if items array shrinks below visibleCount
  useEffect(() => {
    if (visibleCount > items.length && items.length > 0) {
      const adjusted = Math.max(batchSize, Math.min(visibleCount, items.length))
      setVisibleCount(adjusted)
      visibleCountRef.current = adjusted
    }
  }, [items.length, batchSize, visibleCount])

  // Primary trigger: IntersectionObserver
  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel) return

    // If all items are already visible, do not observe
    if (visibleCount >= items.length) return

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (entry && entry.isIntersecting) {
          loadMore()
        }
      },
      { rootMargin }
    )

    observer.observe(sentinel)

    return () => {
      observer.disconnect()
    }
  }, [visibleCount, items.length, rootMargin, loadMore])

  // Secondary trigger: Passive Window Scroll & Resize Fallback
  useEffect(() => {
    if (visibleCount >= items.length) return

    let rafId: number | null = null
    const handleScrollOrResize = () => {
      if (rafId !== null) return
      rafId = requestAnimationFrame(() => {
        rafId = null
        if (isSentinelInView()) {
          loadMore()
        }
      })
    }

    window.addEventListener('scroll', handleScrollOrResize, { passive: true })
    window.addEventListener('resize', handleScrollOrResize, { passive: true })

    // Initial check on mount or when count updates
    handleScrollOrResize()

    return () => {
      window.removeEventListener('scroll', handleScrollOrResize)
      window.removeEventListener('resize', handleScrollOrResize)
      if (rafId !== null) cancelAnimationFrame(rafId)
    }
  }, [visibleCount, items.length, isSentinelInView, loadMore])

  return {
    visibleItems: items.slice(0, visibleCount),
    visibleCount: Math.min(visibleCount, items.length),
    totalCount: items.length,
    hasMore: visibleCount < items.length,
    isLoadingMore,
    sentinelRef,
    loadMore,
    loadAll,
  }
}
