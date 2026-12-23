import type { Course, LessonListItem } from '@/features/learning/components/lesson-list'

// Long Vietnamese names: the narrowest phone must still show every word with no overlap.
export const longName = 'Nguyễn Thị Phương Anh Thư Trần Lê Hoàng Gia'

const lesson = (id: string, title: string, activityCount: number, completed: number): LessonListItem => ({
  id,
  title,
  activityCount,
  completed,
  href: '/studio/video',
  done: false,
})

export const longLesson = lesson(
  'long',
  'Đặt câu hỏi mở để người đối diện tự kể câu chuyện của mình một cách thoải mái',
  12,
  7,
)

export const longCourses: Course[] = [
  {
    id: 'long-1',
    title: 'Giao tiếp đồng cảm trong những cuộc trò chuyện hằng ngày',
    theme: 'mountains',
    done: 12,
    total: 120,
    href: '/studio/course-map?state=mountains',
    lectures: [{ id: 'long-lec', title: 'Lắng nghe', lessons: [longLesson] }],
  },
  {
    id: 'long-2',
    title: 'Phản hồi mang tính xây dựng cho đồng nghiệp và nhóm',
    theme: 'islands',
    done: 0,
    total: 8,
    href: '/studio/course-map?state=islands',
    lectures: [{ id: 'long-lec-2', title: 'Bước đầu', lessons: [lesson('long-b', 'Phản hồi cụ thể', 3, 0)] }],
  },
]
