import { useEffect } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import keys from '@renderer/utils/keys'

/** Re-checked whenever the window regains focus, so plugging a stick in is enough to see its quizzes. */
export function useRecentQuizzes() {
  const query = useQuery({
    queryKey: keys.recentQuizzes(),
    queryFn: () => window.api.recentQuizzes()
  })
  const { refetch } = query

  // TanStack's own focus refetch follows visibility, which doesn't change when
  // the host merely switches back from a file manager.
  useEffect(() => {
    const onFocus = () => void refetch()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [refetch])

  return query
}

export const useRemoveRecentQuiz = () =>
  useMutation({
    mutationFn: (id: string) => window.api.recentRemove(id),
    meta: { invalidateQueries: keys.recentQuizzes() }
  })

export const useClearRecentQuizzes = () =>
  useMutation({
    mutationFn: () => window.api.recentClear(),
    meta: { invalidateQueries: keys.recentQuizzes() }
  })
