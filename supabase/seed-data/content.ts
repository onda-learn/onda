import type { SeedCourse, SeedLesson } from '../../server/content/types.ts'

// Sample content for the first runnable version: workplace communication, in English.
// Every video is published on YouTube under Creative Commons Attribution (CC BY), checked 2026-12-21.
// Onda embeds the YouTube player and stores no copy. Credits sit above each video.
// Transcripts of RVJoEn0ZQwM, 8EVIXlVMA1Q, ufkdj4VqLso and mQNSojz-5I8 are the speakers' words from the video's captions, with punctuation added.
// The transcripts of gbPPRPzB40Q and vrjFhqEE3zM are short sample passages written for the lesson, not the words of the video. CXOV7xZHY6I has none.
// gbPPRPzB40Q also has captions in Vietnamese, translated from its sample passages.
// The image of the sample lesson's last slide: `sample-slide.png` in this folder, stored under this file id.
export const SEED_IMAGE_FILE_ID = '5eed0000-0000-4000-8000-000000000001'
export const SEED_VIDEO_FILE_ID = '5eed0000-0000-4000-8000-000000000002'
// The cover of the first course: `sample-cover.png` in this folder, stored in `course-covers`.
export const SEED_COVER_FILE_ID = '5eed0000-0000-4000-8000-000000000003'

export const lessons: SeedLesson[] = [
  {
    key: 'open-questions-basics',
    title: 'Open and closed questions',
    goal: 'Tell an open question from a closed one and know when each helps.',
    contentLanguage: 'en',
    status: 'published',
    flashcards: [
      { front: 'What does a closed question get?', back: 'A short answer, often one word, such as yes or no.' },
      { front: 'What does an open question ask for?', back: "A description in the person's own words." },
      { front: 'When is a closed question useful?', back: 'To confirm a fact, such as a date.' },
      {
        front: 'What is a good way to turn a closed question into an open one?',
        back: 'Ask what or how, such as "What went well?" instead of "Did it go well?"',
      },
    ],
    activities: [
      {
        kind: 'video',
        // "Questions and Probing for Concreteness", Kelly Allison, CC BY
        url: 'https://www.youtube.com/watch?v=gbPPRPzB40Q',
        transcript: `0:00
A closed question can be answered with one word.
An open question asks for a description.
0:12
Try it. Ask what went well, and not whether it went well.
0:25
Use a closed question to confirm a fact, such as a date.
0:38
Use an open question when you want to learn something new.`,
        captions: {
          vi: `WEBVTT

00:00.000 --> 00:12.000
Câu hỏi đóng có thể trả lời bằng một từ.
Câu hỏi mở mời người nghe mô tả.

00:12.000 --> 00:25.000
Thử nhé. Hãy hỏi điều gì đã diễn ra tốt, đừng hỏi nó có tốt không.

00:25.000 --> 00:38.000
Dùng câu hỏi đóng để xác nhận một chi tiết, chẳng hạn ngày tháng.

00:38.000 --> 00:45.000
Dùng câu hỏi mở khi bạn muốn biết thêm điều mới.`,
        },
      },
      {
        kind: 'quiz',
        questions: [
          {
            prompt: 'Which one is an open question?',
            choices: [
              { text: 'Did the release go well?', explanation: 'It can be answered with one word, so it is closed.' },
              {
                text: 'What went well in the release?',
                explanation: 'It asks for a description, so it invites a full answer.',
                correct: true,
              },
              { text: 'Was the release on time?', explanation: 'Yes or no is enough, so it is closed.' },
            ],
          },
          {
            prompt: 'A teammate gives one-word answers in a meeting. What is the best next step?',
            choices: [
              {
                text: 'Ask another yes or no question.',
                explanation: 'Another closed question gets another short answer.',
              },
              {
                text: 'Ask "How do you see it?"',
                explanation: 'An open question gives room to explain.',
                correct: true,
              },
              { text: 'Move on to the next topic.', explanation: 'You lose the chance to learn what they think.' },
            ],
          },
        ],
      },
      {
        kind: 'video',
        // "Writing good interview questions for user interviews", Superbloom Design, CC BY
        url: 'https://www.youtube.com/watch?v=RVJoEn0ZQwM',
        transcript: `0:03
So the foundational document of a user interview is called an interview guide and it's a list of questions that you've prepared that you may ask in the interview. The interview guide is not meant to limit you. You can ask questions that are not in the interview guide. You can reword questions that are in the interview guide. You can leave some off if they don't make sense. You can rearrange them.
0:22
What the interview guide does is helps you stay focused and removes some of the mental load from you. You don't have to think of the next question to ask. It's written there. Using an interview guide is also where this term of the semi-structured interview comes from. It makes your interviews easier to compare to one another when you've talked about the same themes and used some of the same questions.
0:41
The first part of your interview guide is the most formulaic part, the introduction. You will say who you are, the goal of the interview, the length of the interview. You will tell them that they can stop at any time and that they can skip any questions. You will ask for their consent for the recording and or note-taking that you're doing. You will explain your data handling and data deletion policies. You will tell them what you're going to do with the recording file or the notes. And you'll ask if they have any questions before you get started.
1:03
Once the intro is done and you've answered any questions that they have, it's time to move into your warm-up questions. Warm-up questions are questions that are pretty easy for people to answer. They're concrete. They're factual. They don't have to reflect or dig deep in order to come up with an answer. My default warm-up question is, "Can you introduce yourself and tell me a little bit about what you do?"
1:21
Other good warm-up questions maybe to follow up are questions that ask a little bit about their history. How long have you worked in this field? How did you get started doing this? How did you find out about this? Can you walk me through the process of how you do a thing?
1:34
These questions help people get started thinking about the topic. They also give you a lot of details that you can come back to later. And they help you get a sense of which other questions in your interview guide are going to be appropriate to ask.
1:46
Then you're going to slowly move into your core questions. And you're going to divide these by theme area. You can announce the theme area or you can just kind of start asking about it. Like you can say, "So, I'd like to ask you a few questions about privacy." Or you can just say, "In what ways has privacy been a concern for you in that process?" Either way works. Whatever feels more natural to you.
2:03
I'm going to give you guidelines for what makes a good interview guide question. If something else comes out of your mouth while you're talking to somebody, that's fine. The questions in your interview guide should more or less adhere to these guidelines.
2:15
The question should be open-ended, not a yes or no answer. It also shouldn't have the answer that you're expecting in the question, like, "Don't you think people rely too much on LLMs?" or "Isn't it true that LLM usage is increasing drastically?" Try and refrain from that and phrase questions in a neutral way and an open-ended way so that yes or no isn't the answer.
2:30
Questions should be personal. Ask about the person you're talking to. They're the expert in themselves. Don't ask about their opinions of others. So, don't ask something like, "Do you think other people like this?" or "Do you think people would like?" Don't ask them to speculate about like folks in general.
2:49
First of all, like what is folks in general? Is that like their friends, their bubble, their family? What? You're not going to get a good answer. There's no way you could. And also, the answer is just going to be a little bit blah and averaged out like, "Yeah, I think so." Or maybe not. You're not going to get a strong answer that you can really do something interesting with.
3:08
So instead, say, "Do you like this?" Or, "Has this been useful to you?" The asterisk to this is if they work in like a customer or client or support or a public facing position, you of course want to ask questions about the issues that they're seeing from other people. You are asking them about their job. You're asking them about their impressions, but the impressions are from other people because that's their role.
3:28
Here's an interesting one. Don't ask people usually questions. Ask questions about a specific time. Do not ask people how often they do something. We're a terrible judge of that. Think about your own answer to the questions, how often do you usually exercise? Okay, think about that.
3:44
When is the last time you exercised? Which of those is a more interesting answer? Which of those gives a more accurate picture of what your life actually looks like? The last time, right? It doesn't have to be the last time. You can also ask for a memorable time or the best time, the weirdest time, the most surprising time, the first time. Just ask about a specific story.
4:08
Don't ask about their impression of something in general. You don't want a gray, beige, averaged answer. You want as specific a story as you can possibly get for them. Look for those stories. So, your interview guide questions should be open-ended, personal, and specific.
4:23
Also, when you're in this core part of the interview, you want to have some follow-up prompts on the tip of your tongue. You don't need to write these down. You'll get used to these. These are just the sort of like, "Oh, wow. Tell me more." kinds of prompts. Think of how you usually say this. Everybody has different ways and different formulations of saying this. Say more. How did that strike you? How did that feel? Oh, wow. Why do you think that is? What's behind that?
4:40
So, that's the core of your interview where you're asking these specific personal open-ended questions and then digging a little deeper, looking for stories. About 5-10 minutes before the end of your interview, you might even want to go up a level from that and ask questions about exploring new ideas together.
4:57
These are questions like, "So, what would be your dream scenario about this, that, and the other?" If you had a magic wand, what's one thing you would change about this thing? How would you feel if this thing were to change? Where do you see this going? Note that it actually would not work to start the interview with these questions. These are hard questions. You need to have a rapport built. They need to have been thinking about the topic for a little while. So, save them for the end.
5:18
Finally, your closing questions are also a bit more standardized and formulaic like at the beginning. Ask people, is there anything I didn't ask about that I should have? Is there anything else you'd like to tell me? And then thank people. Remind them what you're going to do with the notes or the recording. Make sure they know how to contact you and make sure you know how they would like to be contacted with updates about the project or descriptions of your next steps.
5:40
So, a list of all of these questions is your interview guide. It will be more than you can cover. That's okay. It just takes the load off of you in the moment so that you don't have to think so hard during the interview. So that you can focus on building rapport, on letting the other person be the expert in themselves, and on being curious, listening to them, and learning from them.`,
      },
      {
        kind: 'quiz',
        questions: [
          {
            prompt: 'You give feedback to a colleague. Which opening keeps the talk open?',
            choices: [
              { text: 'You missed the deadline, right?', explanation: 'It pushes toward a yes and sounds like blame.' },
              {
                text: 'What got in the way of the deadline?',
                explanation: 'It asks for their view and points to causes, not blame.',
                correct: true,
              },
              { text: 'Will you meet the next one?', explanation: 'It is closed and only asks for a promise.' },
            ],
          },
        ],
      },
    ],
  },
  {
    key: 'follow-up-questions',
    title: 'Ask follow-up questions',
    goal: 'Use a short follow-up question to get a clear, concrete answer.',
    contentLanguage: 'en',
    status: 'published',
    flashcards: [
      { front: 'What is a follow-up question for?', back: 'To understand the answer you just heard.' },
      {
        front: 'What makes a follow-up question work?',
        back: 'It builds on the last answer and asks for something concrete.',
      },
      { front: 'Name one short follow-up to a vague answer.', back: '"Can you give me an example?"' },
    ],
    activities: [
      {
        kind: 'video',
        // "Healthcare Asking follow-up questions", Language, literacy, numeracy & cultural capability, CC BY
        url: 'https://www.youtube.com/watch?v=vrjFhqEE3zM',
        transcript: `1
00:00:00,000 --> 00:00:06,000
A follow-up question helps you understand the answer you just heard.

2
00:00:06,000 --> 00:00:14,000
Ask for an example, such as: can you tell me about the last time?

3
00:00:14,000 --> 00:00:22,000
A short question keeps the other person talking.`,
      },
      {
        kind: 'quiz',
        questions: [
          {
            prompt: 'A client says, "The process is confusing." Which follow-up is best?',
            choices: [
              {
                text: 'Which step confused you most?',
                explanation: 'It narrows a vague remark to a concrete step.',
                correct: true,
              },
              { text: 'Is that all?', explanation: 'It closes the talk and adds no detail.' },
              {
                text: 'Everyone else finds it easy.',
                explanation: 'It is a statement, not a question, and it shuts the client down.',
              },
            ],
          },
        ],
      },
      {
        kind: 'video',
        // "The Art of Asking Questions 7 C's #6: Clarify", Brighton Leadership, CC BY
        url: 'https://www.youtube.com/watch?v=8EVIXlVMA1Q',
        transcript: `0:00
Do you use follow-up questions in conversation? If you are listening to understand versus listening to respond, then a follow-up question is a powerful way to confirm your understanding.
0:16
A follow-up question enables the person you're communicating with to experience a greater level of self-awareness and ensures that you understand or get what they are saying.
0:29
Why are follow-up questions so powerful? They signal to your conversation partner that you are listening, that you care, and that you want to know more. People interacting with a partner who asks a lot of follow-up questions and listens carefully without judgment tend to feel respected and heard.
0:49
There are two types of clarity that you can get from follow-up questions. First, clarity for you. When someone shares something with you, a follow-up question helps you clarify your understanding and close the communication circle. There are a lot of reasons that can result in a situation where what you think you heard is actually not what the person meant.
1:12
The second type of clarity you can get is clarity for your conversation partner. This is at the heart of great coaching. Skilled coaches ask follow-up questions to help the person being coached think about what they've said and reach aha moments that they could never get to on their own.
1:32
There's something incredibly powerful when someone's deeply listening and asks a follow-up question. It helps excavate your partner's thinking and move them beyond what was already said.
1:46
The best clarifying question is a neutral and open-ended question versus a closed question. Adding your opinion or judgment to the question is the opposite of neutral. For example, someone shares a challenge they were having about their manager and you say, "Don't worry about it. They're on their way out anyhow." A better response would be, "You said that you were concerned about your manager," and then allow them to respond back.
2:09
Questions with would, should, is, are, and do you think all lead to yes or no, which are closed questions. Questions with who, what, where, when, or how are open questions. They lead to thoughtful answers and provide much more insight than a yes or no.
2:27
The purpose of a follow-up question is to acknowledge what the person is saying. This is not approval or agreement or even advising. It's simply restating what you heard or asking for more information on a specific element of what you heard.
2:43
Here's how you can use follow-up questions to create clarity as you are listening carefully and without judgment. Repeat back an especially meaningful bit of conversation. Now, this is not the brush-off, "Let me demonstrate how well I listen because I can parrot it back to you what he said."
3:01
This is repeating to serve as a mirror in order for the person to continue exploring that conversation path. I was listening to a colleague recently who kept telling me that everything was terrifying.
3:13
I repeated back that I heard him use the word terrifying repeatedly. I asked what it meant and whether he was intentionally using that word. Through this restatement and follow-up question, he recognized how his repeated use of the word terrifying was actually limiting his thinking.
3:27
Practice focusing on what the other person is saying. When you sense energy or emotion around something, reflect that back to him or her. "You seem to have strong feelings about this."
3:43
When you're asking follow-up questions to get clarity for yourself, there are a few phrases that are great to add to your conversational toolkit. Think of it as a wrapper. Begin with a statement like, "What I heard you say is," then repeat or explain your understanding, followed by, "What have I missed?" or "How would you improve my understanding?"
4:03
Remember that "Do you understand?" isn't useful. That's a yes or no or a closed question. Follow-up reflections or questions enable you to listen to understand and listen to connect. Add them to your communication toolkit to increase your level of effectiveness!`,
      },
      {
        kind: 'quiz',
        questions: [
          {
            prompt: 'Which swap turns "Are you happy with the plan?" into an open question?',
            choices: [
              { text: 'Do you like the plan?', explanation: 'It is still a yes or no question.' },
              {
                text: 'What would you change in the plan?',
                explanation: 'It asks for ideas, not a verdict.',
                correct: true,
              },
            ],
          },
          {
            prompt: 'A colleague tells you they are worried about their manager. Which reply is a neutral follow-up?',
            choices: [
              {
                text: 'You said you were concerned about your manager.',
                explanation: 'It restates what you heard and lets them go on.',
                correct: true,
              },
              {
                text: 'Don’t worry about it. They are on their way out anyhow.',
                explanation: 'It adds your opinion, which is the opposite of neutral.',
              },
              {
                text: 'Do you think you should talk to them?',
                explanation: 'A question with "do you think" leads to yes or no, so it is closed.',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    key: 'questions-in-one-on-ones',
    title: 'Questions that open a one-on-one',
    goal: 'Start a one-on-one with a question that invites the other person to lead.',
    contentLanguage: 'en',
    status: 'published',
    activities: [
      {
        kind: 'video',
        // "What to Say in Your First One on One Meeting as a New Manager", LeDuc Leadership & Media Group, CC BY
        url: 'https://www.youtube.com/watch?v=ufkdj4VqLso',
        transcript: `0:00
Your first one-on-one is in 45 minutes and you have no idea what to say. The person across the table used to be your peer. Here's the part nobody warns you about. That first meeting sets the tone for everyone after it, and you only get one.
0:17
And this one's not just my opinion. Stick with me, cuz the data here is about as direct as it gets. Gallup surveyed more than 7,000 American employees. The ones whose managers hold regular meetings with them are almost three times as likely to be engaged. Three times.
0:29
My first week as a flight commander, I sat with every one of my people one at a time. No one told me where to start, so I had to figure it out as I went. By the end of the week I figured out where we needed to improve and knew the questions to ask for next time. Today I'm going to give you four tactics to run your first one-on-one that earns you something, plus a bonus tactic. Let's get into it.
0:48
Tactic number one is to send the agenda before the invite. Just two lines, and here's exactly what they say. Line one, what is going well and what is slowing you down? Line two, what do you need from me? That's the entire agenda. No agenda reads as an interrogation. These two lines read as respect.
1:06
So here's a quick gut check. Think about the last one-on-one you sat in. Did you know what it was about before you walked in? Sit with that for a second. Tactic number two borrows from Andy Grove, who ran Intel. He said the one-on-one belongs to the person you are meeting with, not to you. So take those two agenda lines and turn them into three questions you actually ask out loud.
1:25
The first two come straight out of line one. What is going well that I can't see? What is slowing you down? The third one is line two word for word. What do you need from me? Three questions, two agenda lines, nothing on the page they hadn't already seen, then just stop talking and start listening.
1:42
If this is hitting home for you, do me a favor. Hit subscribe so that the next new manager like you finds this, too. It only takes 1 second. Really appreciate it. All right, back to it. Tactic number three is to ask for one thing to stop doing. Say it like this. Name one thing I am doing that you would stop tomorrow. A stop is easier to answer than feedback.
2:03
All right, real quick before we get into the next tactic. Leaders can't afford to be uninformed, but who has time to sort fact from spin anymore? I use inform.now. It tells me the day's news every morning. No bias, no clickbait, no ads.
2:15
I partner with them cuz I actually use it. So, full transparency, I earn a small referral if you upgrade. Try it for free at inform.co/jld. That's i n f m d.co/jld. All right, back into it.
2:29
Tactic number four is a written recap in two lines. What we decided, who owns the next step, sent inside the hour. In the military, we call that a debrief. We talk about those a lot on here.
2:40
All right, here's your bonus tactic. 25 recurring minutes in the calendar, not 60. Schedule it as a recurring appointment so it doesn't get lost in the shuffle trying to schedule it each week. Remember our calendar rule. If it's on the calendar, we can only move it, not delete it.
2:54
Here's your recap. Agenda before the invite, two lines, three questions, stop talking, ask for one thing to stop doing, two-line recap inside the hour, and 25 recurring minutes every week. All right, that's all for this week. Tell me in the comments, what's the one question you'll open with?
3:11
If this helped, like it, share it with a new manager, and subscribe so you never miss one of our leadership TTP videos. And when you're ready to lead with more confidence and less guessing, leave a comment, slide into my DMs, I do not mind, or email me at info@leducleadership.com.
3:24
You can see everything we do on the website leducleadership.com. And if your team hasn't decided to trust you yet, watch what to do when your team doesn't respect you next. We'll put it right here on the end screen, you can tap it and go. All right, get out there, do great things today. Onward and upward.`,
      },
      {
        kind: 'quiz',
        questions: [
          {
            prompt: 'Which question does the video tell you to ask in a first one-on-one?',
            choices: [
              { text: 'Is everything fine?', explanation: 'A yes ends the talk before it starts.' },
              {
                text: 'What is slowing you down?',
                explanation: 'It is one of the three questions, and the meeting belongs to the other person.',
                correct: true,
              },
            ],
          },
        ],
      },
      {
        kind: 'video',
        // "Leading Effective One on One Meetings Practical Skills", iStudy, CC BY
        url: 'https://www.youtube.com/watch?v=mQNSojz-5I8',
        transcript: `0:14
Hello, and welcome to Leading Effective One-on-One Meetings. I'm Mike Layton, and I'm your primary trainer for this course.
0:25
I'm a former senior manager with Deloitte Consulting, and I've spent the last 15 years training managers, supervisors, leaders, and professionals like you. I've written 14 books, and I've developed a number of video training courses just like this one.
0:44
By the end of this course, you'll be able to plan and prepare for effective one-on-one meetings. You'll be able to conduct those meetings with confidence, making sure that you and the other person are completely comfortable.
1:01
And we'll take you through techniques that will enable you to get the best out of your meetings, and you'll learn about a range of different one-on-one meetings that you're likely to encounter and need to lead.
1:14
So what are the topics you're going to learn about? Let's take a look. You'll learn about the different types of one-on-one meeting, planning and preparing your meeting, putting together an effective agenda.
1:32
You'll learn about how to build rapport, and how men and women each perceive a mixed meeting, with advice from each.
1:43
You'll learn how to listen well. You'll learn questioning skills, and finally how to adapt to a range of meeting types that you'll need as a manager, a project manager, a team leader, or other form of professional.
2:01
In this course, I'll be joined by Felicity Dwyer. Felicity is an experienced trainer with 15 years of experience running professional management training throughout the UK. Her accredited ILM programs are highly regarded, and I look forward to working with Felicity on this program.
2:22
And you'll also be able to practice your skills throughout this program. We've got preparation exercises, reflections, and self-assessments for you to carry out as you learn the skills of leading effective one-on-one meetings. So I look forward to taking you through all the skills you'll need. Let's get started.`,
      },
      {
        kind: 'quiz',
        questions: [
          {
            prompt: 'What will you be able to do by the end of the course in the video?',
            choices: [
              {
                text: 'Plan, prepare and lead one-on-one meetings with confidence.',
                explanation: 'The trainer names planning, preparing and conducting the meetings.',
                correct: true,
              },
              { text: 'Run large team meetings.', explanation: 'The course is about meetings between two people.' },
              {
                text: 'Replace one-on-one meetings with written updates.',
                explanation: 'The course teaches how to hold these meetings, not how to drop them.',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    key: 'feedback-vi',
    title: 'Phản hồi đồng nghiệp',
    goal: 'Nói điều cần nói với đồng nghiệp mà vẫn giữ được tình cảm.',
    contentLanguage: 'vi',
    status: 'published',
    activities: [
      {
        kind: 'slides',
        slides: [
          { layout: 'title', title: 'Phản hồi đồng nghiệp', subtitle: 'Nói điều cần nói mà vẫn giữ được tình cảm' },
          {
            layout: 'points',
            title: 'Một lời phản hồi tốt',
            points: [
              'Nói về việc đã xảy ra, không nói về con người',
              'Nói sớm, khi chuyện còn mới',
              'Nói riêng, không nói trước cả nhóm',
            ],
          },
          { layout: 'quote', quote: 'Điều gì mình không nói ra, người kia không có cách nào sửa.' },
          {
            layout: 'comparison',
            title: 'Hai cách nói cùng một việc',
            left: { label: 'Đổ lỗi', points: ['Bạn lúc nào cũng nộp trễ.', 'Người nghe thấy mình bị đánh giá.'] },
            right: {
              label: 'Mô tả việc',
              points: ['Báo cáo tuần này nộp trễ hai ngày.', 'Người nghe thấy việc cần sửa.'],
            },
          },
          {
            layout: 'steps',
            title: 'Ba bước khi nói',
            steps: ['Nói điều bạn đã thấy', 'Nói điều đó ảnh hưởng đến ai', 'Hỏi người kia nghĩ thế nào'],
          },
          {
            layout: 'image',
            title: 'Nói xong, lắng nghe',
            caption: 'Sau khi nói, hãy để người kia trả lời.',
            image: { file_id: SEED_IMAGE_FILE_ID, alt: 'Sóng biển nhẹ dưới bầu trời sáng' },
          },
        ],
      },
      {
        kind: 'quiz',
        questions: [
          {
            prompt: 'Câu nào nói về việc đã xảy ra, không đổ lỗi?',
            choices: [
              { text: 'Bạn lúc nào cũng cẩu thả.', explanation: 'Câu này nói về con người, không nói về việc.' },
              {
                text: 'Báo cáo tuần này có ba chỗ sai số.',
                explanation: 'Câu này chỉ ra việc cụ thể, người nghe biết cần sửa gì.',
                correct: true,
              },
              { text: 'Bạn không biết làm báo cáo à?', explanation: 'Câu này mỉa mai, người nghe sẽ phòng thủ.' },
            ],
          },
          {
            prompt: 'Nên nói phản hồi vào lúc nào?',
            choices: [
              {
                text: 'Sớm, khi chuyện còn mới.',
                explanation: 'Hai bên còn nhớ rõ việc đó, nên dễ sửa.',
                correct: true,
              },
              { text: 'Chờ đến buổi đánh giá cuối năm.', explanation: 'Để lâu, người nghe không còn nhớ việc cũ.' },
              { text: 'Trong buổi họp cả nhóm.', explanation: 'Nói trước mọi người làm người nghe ngại.' },
            ],
          },
        ],
      },
    ],
  },
  {
    key: 'uploaded-video-sample',
    title: 'Uploaded video sample',
    goal: 'Play a video that the organization stores in its own private storage.',
    contentLanguage: 'en',
    status: 'published',
    activities: [
      { kind: 'video', upload: true },
      {
        kind: 'quiz',
        questions: [
          {
            prompt: 'Where does this video play from?',
            choices: [
              {
                text: 'The organization’s own storage.',
                explanation: 'A signed link lets only a member who may read the lesson play it.',
                correct: true,
              },
              { text: 'YouTube.', explanation: 'A link to YouTube is the other way to add a video.' },
            ],
          },
        ],
      },
    ],
  },
  {
    key: 'team-onboarding',
    title: 'Welcome to the team',
    goal: 'Know what the team expects of you in the first week.',
    contentLanguage: 'en',
    status: 'published',
    activities: [
      { kind: 'slides', slides: [{ layout: 'title', title: 'Welcome to the team', subtitle: 'Your first week' }] },
      {
        kind: 'quiz',
        questions: [
          {
            prompt: 'What do you do first?',
            choices: [
              { text: 'Meet your team.', explanation: 'It is the point of the lesson.', correct: true },
              { text: 'Wait to be asked.', explanation: 'It misses the point of the lesson.' },
            ],
          },
        ],
      },
    ],
  },
  {
    key: 'retired-topic',
    title: 'A retired topic',
    goal: 'Know why this topic left the catalogue.',
    contentLanguage: 'en',
    status: 'published',
    activities: [
      { kind: 'slides', slides: [{ layout: 'title', title: 'A retired topic', subtitle: 'Kept for the record' }] },
      {
        kind: 'quiz',
        questions: [
          {
            prompt: 'Why is this lesson hidden?',
            choices: [
              { text: 'Its course is unpublished.', explanation: 'It is the point of the lesson.', correct: true },
              { text: 'It never existed.', explanation: 'It misses the point of the lesson.' },
            ],
          },
        ],
      },
    ],
  },
  {
    key: 'draft-listening',
    title: 'Listen before you ask (draft)',
    goal: 'Show that you listen by asking about what the other person just said.',
    contentLanguage: 'en',
    status: 'draft',
    activities: [
      {
        kind: 'video',
        // "Healthcare Active listening", Language, literacy, numeracy & cultural capability, CC BY
        url: 'https://www.youtube.com/watch?v=CXOV7xZHY6I',
      },
      {
        kind: 'quiz',
        questions: [
          {
            prompt: 'What shows that you listened?',
            choices: [
              {
                text: 'A question that builds on the last answer.',
                explanation: 'It proves you took in what was said.',
                correct: true,
              },
              { text: 'A question from your prepared list.', explanation: 'It can ignore what the person just said.' },
            ],
          },
        ],
      },
    ],
  },
]

export const courses: SeedCourse[] = [
  {
    title: 'Asking better questions',
    theme: 'space',
    cover: true,
    description: 'Two short lessons on open questions and follow-ups for everyday work talks.',
    lectures: [
      { title: 'Open questions', lessons: ['open-questions-basics'] },
      { title: 'Follow-up questions', lessons: ['follow-up-questions'] },
    ],
  },
  {
    title: 'Team onboarding',
    theme: 'islands',
    description: 'A short guide for invited members.',
    audience: 'invited',
    members: ['learner'],
    lectures: [{ title: 'First week', lessons: ['team-onboarding'] }],
  },
  {
    title: 'Retired catalogue',
    theme: 'mountains',
    description: 'An unpublished course that no member reads.',
    status: 'unpublished',
    lectures: [{ title: 'Old topics', lessons: ['retired-topic'] }],
  },
]
