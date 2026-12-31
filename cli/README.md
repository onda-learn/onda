# Onda on the command line

Let your own AI agent work in Onda as you. You install one tool, connect it with a code, and then ask your agent for what you need.

[Agent access](https://github.com/onda-learn/onda/blob/main/docs/features/agent-access.md) says what an agent may do.

## Before you start

- You can sign in to your organization's Onda in a browser.
- You know its address, such as `https://onda.example.com`.
- You have an AI agent that can run commands on your computer.

## 1. Install the tool

**On a Mac**, with [Homebrew](https://brew.sh):

```bash
brew install onda-learn/tap/onda
```

**On Windows or Linux**, with [Node.js](https://nodejs.org) 24 or later:

```bash
npm install -g https://github.com/onda-learn/onda/releases/latest/download/onda-cli.tgz
```

If PowerShell refuses to run scripts, type `npm.cmd` in place of `npm` and `onda.cmd` in place of `onda`.

## 2. Teach your agent

With [Node.js](https://nodejs.org) 22.20 or later:

```bash
npx skills add onda-learn/onda -g
```

The command asks which agents you use and puts the skill where they look for it. It sends anonymous usage data to its makers. To stop that, set `DISABLE_TELEMETRY=1`.

The tool also carries the skill. This command needs no download:

```bash
onda skill install
```

It puts the skill in `.agents/skills` in your home folder, and in `.claude/skills` when you use Claude Code. For an agent that reads another folder, add `--dir <folder>`.

Start your agent again so that it finds the skill.

## 3. Connect

1. Ask your agent: "Connect to Onda at `https://onda.example.com`."
2. The agent shows you a code of eight letters, and your browser opens the page that asks for it. If no page opens, copy the address that the agent shows.
3. Sign in if Onda asks you to. On the first sign-in to a new account, open your profile afterwards and choose **Connect an agent**.
4. Enter the code and read the notice. It names the computer that the tool runs on. Confirm only a code that you asked for just now, on a computer that you know. You can then close the page.
5. Your agent answers with your name. If it does not, tell it that you confirmed.

You can also connect in a terminal: `onda connect start https://onda.example.com`. The command waits until you confirm. Your agent then works with the same sign-in. On a Mac, the app that started the tool comes back to the front.

## 4. Ask for a lesson

Give your agent the material and say what a learner should remember. For example:

> Write an Onda lesson from this video link and `talk.srt`. The goal: ask one open question in each meeting. Add one quiz question.

For a private recording, give the agent an MP4 file of at most 500 MB in place of a link.

1. The agent writes a draft and corrects what Onda says it still lacks.
2. Open the draft in Onda and try it as a learner.
3. Tell your agent what to change, or tell it to share the lesson. It asks you before it shares, deletes or removes one.
4. To change a lesson that you shared, tell your agent what to change. It saves the change as an update of the lesson, then shares the update.

[Lesson publication](https://github.com/onda-learn/onda/blob/main/docs/features/lesson-publication.md) says what happens after you share, and when an update waits for an admin.

## 5. Ask for a course

A course puts lessons in order. Share its lessons first, then say what you want. For example:

> Make a course "Good meetings" with two lectures. "Before the meeting" holds the lesson about agendas. "In the meeting" holds the two lessons about questions. Give it the compass cover.

1. The agent shows you the outline. Check it.
2. Tell your agent to publish it. It asks you before it publishes, unpublishes or deletes a course.
3. Open the course in Onda and try it as a learner. Your agent gives you the link.
4. Name the people who should learn it. Your agent finds them in Onda and adds them. Onda sends them no message, so send them the link.
5. To reach everyone in your organization, tell your agent to ask for it. An admin decides.

A lesson that waits for review can be in your course at once. The course shows it after an admin approves it. Until then, the people in your course can open it through the lesson's own link. An admin reads a course too, in every state.

An admin can change any course in the same way. They can also ask their agent what waits for a decision, and have it approve or decline a lesson, remove one, or open, decline, feature, disable or enable a course.

[Courses](https://github.com/onda-learn/onda/blob/main/docs/features/courses.md) holds the rules.

## Use more than one Onda

You can connect to several installations, such as one at work and one at home. Connect to each one once, as in step 3. A new connection keeps the others.

- Say where the work belongs: "Write this lesson on `https://home.example.com`." If you do not say, your agent asks.
- To see your connections, ask your agent, or run `onda session list`. It shows each address, your name there and whether the connection works.
- In a terminal, add `--at` and the address to a command: `onda lesson list --at https://home.example.com`.

A connection that ended stays in the list. If you no longer need it, ask your agent to remove it.

The tool keeps one account for each address. If you connect to the same address with another account, it replaces the first one.

## Disconnect

Ask your agent to sign out of Onda. With several installations, say which one. An agent that you do not use for 30 days is signed out by itself.

## Update

| System | Command |
| --- | --- |
| Mac | `brew upgrade onda-learn/tap/onda` |
| Windows, Linux | The install command again |

Then add the skill again, with the command that you used before.

## When something goes wrong

| What you see | What to do |
| --- | --- |
| You do not want the tool to open your browser | Set `ONDA_NO_BROWSER=1`. |
| Onda refuses the code | Ask your agent to connect again. A code works once, for 10 minutes. |
| The tool says that you are not signed in | Ask your agent to connect again. |
| The tool names a newer version of Onda | Ask the person who runs your Onda to upgrade it. |
| A video stops halfway | Ask your agent to send the same file again. It goes on where it stopped. |
| The storage does not accept a file this large | Ask the person who runs your Onda to raise the limit. |
| The tool cannot reach Onda | Check the address and your connection. The tool uses `https` only. |
