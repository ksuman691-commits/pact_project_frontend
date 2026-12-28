/**
 * Questions people have before they sign up. Shown on the home page and sent to search
 * engines as FAQ data (the same words in both places). Keep every answer true to the
 * Terms (section 8, money) and the Privacy Policy; change them together.
 */
export interface FaqItem {
  q: string
  a: string
}

export const MONEY_FAQ: FaqItem[] = [
  {
    q: 'Is CirclePact free?',
    a: 'Yes. Making pacts, posting your daily proof, joining circles and sending dares are all free, with no subscription. Money only comes in if you choose to tip someone, pay to watch a paid pact, or offer a dare reward.',
  },
  {
    q: 'How do tips work?',
    a: 'If a creator turns tips on, you can send them money from your own UPI app. It goes straight from you to them. CirclePact doesn’t hold the money or take a cut.',
  },
  {
    q: 'What is a paid pact?',
    a: 'A creator can lock the moments of a pact behind a price. You see the price before you pay, and you pay the creator directly over UPI. Nobody pays to make or join an ordinary pact.',
  },
  {
    q: 'Are dare rewards a bet?',
    a: 'No. Only the person who sets a dare can offer a reward, as a promise to you. Doing a dare never costs you anything, and you never owe money for not finishing it.',
  },
  {
    q: 'Do taxes apply?',
    a: 'Money you receive through tips, paid pacts or dare rewards may count as income, and you’re responsible for any tax on it. The Terms of Service explain this in section 8.',
  },
]

export const APP_FAQ: FaqItem[] = [
  {
    q: 'Who can see my photos?',
    a: 'Only the people you choose for each pact: everyone, your followers, or one circle. Private circles are hidden from anyone outside them. Your profile page shows only the pacts you share with everyone.',
  },
  {
    q: 'What if I miss a day?',
    a: 'Every week has one rest day that still counts. If you miss a day and come back within 48 hours, you keep most of your streak.',
  },
  {
    q: 'Do I need to download an app?',
    a: 'No. CirclePact works in your phone’s browser. You can add it to your Home Screen so it opens like an app and can send you reminders. On Android you can also download the app from circlepact.com/android.',
  },
  {
    q: 'Can I delete my account?',
    a: 'Yes, any time from Edit profile. Your account is hidden straight away and fully deleted after 30 days, unless you sign in again to cancel. The Privacy Policy lists the few records the law makes us keep.',
  },
]
