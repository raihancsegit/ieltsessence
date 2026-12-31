import type { Metadata } from "next";
import Link from "next/link";
import { MapPin, Phone, Award, CheckCircle2, ArrowRight, BookOpen } from "lucide-react";

export const metadata: Metadata = {
  title: "Best IELTS Coaching in Badda, Dhaka | IELTS ESSENCE (Badda Branch)",
  description:
    "Looking for the best IELTS coaching in Badda, Dhaka? Visit IELTS ESSENCE at Cha-75/C, SM Bhaban, Hossain Market, Badda, Dhaka-1212. Band 8.5 mentors, Speaking Club & Mock Tests.",
  keywords: [
    "Best IELTS coaching in Badda",
    "Badda best IELTS",
    "IELTS coaching Badda Dhaka",
    "IELTS center Uttar Badda",
    "IELTS center Madhya Badda",
    "বাড্ডা সেরা আইইএলটিএস",
  ],
  alternates: {
    canonical: "/ielts-coaching-in-badda",
  },
};

const baddaFaqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "Which is the best IELTS coaching center in Badda, Dhaka?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "IELTS ESSENCE (located at Cha-75/C, SM Bhaban, Hossain Market, Badda, Dhaka-1212) is widely chosen by Badda, Uttar Badda, Madhya Badda, Merul Badda, and Rampura students for Band 8.5 mentors, line-by-line writing evaluation, daily speaking practice, and full 4-module mock tests.",
      },
    },
    {
      "@type": "Question",
      name: "Where is IELTS ESSENCE Badda campus located?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Cha-75/C, SM Bhaban, Main Road (Hossain Market), Badda, Dhaka-1212. Contact: 01738-474611 or 01540-796074.",
      },
    },
  ],
};

export default function BaddaIeltsPage() {
  return (
    <div className="min-h-screen bg-slate-50 py-14 px-4 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(baddaFaqSchema) }}
      />
      <div className="max-w-5xl mx-auto space-y-10">
        <div className="bg-slate-900 text-white rounded-3xl p-8 md:p-12 shadow-xl border border-slate-800 space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-bold border border-amber-500/30">
            <MapPin className="w-3.5 h-3.5" /> Badda, Dhaka-1212 • Main Road, Hossain Market
          </div>
          <h1 className="text-3xl md:text-5xl font-black leading-tight">
            Best IELTS Coaching Center in Badda, Dhaka — <span className="text-amber-400">IELTS ESSENCE</span>
          </h1>
          <p className="text-slate-300 text-base md:text-lg max-w-3xl leading-relaxed">
            বাড্ডা, উত্তর বাড্ডা, মধ্য বাড্ডা, মেরুল বাড্ডা ও রামপুরা এলাকার শিক্ষার্থীদের জন্য Band 8.5 স্কোরার মেন্টর, লাইন-বাই-লাইন Writing ইভালুয়েশন, ডেইলি Speaking ক্লাব এবং পূর্ণাঙ্গ Mock Test সুবিধাসহ আধুনিক IELTS প্রস্তুতি।
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/courses"
              className="px-6 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm inline-flex items-center gap-2"
            >
              কোর্সসমূহ দেখুন <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/mock-tests"
              className="px-6 py-3 rounded-xl bg-white text-slate-900 hover:bg-slate-100 font-bold text-sm inline-flex items-center gap-2"
            >
              <BookOpen className="w-4 h-4" /> ফ্রি Mock Test দিন
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              title: "Band 8.5 Scorer Mentors",
              desc: "অভিজ্ঞ ও প্রমাণিত Band 8.5 মেন্টরদের সরাসরি গাইডেন্স ও ব্যক্তিগত ফিডব্যাক।",
            },
            {
              title: "Line-by-Line Writing & Speaking",
              desc: "প্রতিটি Writing অ্যাসাইনমেন্টের বিস্তারিত মূল্যায়ন ও ১-টু-১ Speaking প্র্যাকটিস।",
            },
            {
              title: "Real Exam Mock Tests",
              desc: "আসল IELTS পরীক্ষার পরিবেশে Listening, Reading, Writing ও Speaking মক টেস্ট।",
            },
          ].map((item, idx) => (
            <div key={idx} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-2">
              <Award className="w-6 h-6 text-rose-600" />
              <h2 className="text-lg font-bold text-slate-900">{item.title}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-sm grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
          <div className="space-y-3">
            <h2 className="text-2xl font-black text-slate-900">বাড্ডা ব্রাঞ্চ ঠিকানা ও যোগাযোগ</h2>
            <p className="text-sm text-slate-700 flex items-start gap-2">
              <MapPin className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>Cha-75/C, SM Bhaban, Main Road (Hossain Market), Badda, Dhaka-1212</span>
            </p>
            <p className="text-sm text-slate-700 flex items-center gap-2">
              <Phone className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>01738-474611 • 01540-796074</span>
            </p>
          </div>
          <div className="space-y-2 text-sm text-slate-700">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" /> উত্তর বাড্ডা, মধ্য বাড্ডা ও মেরুল বাড্ডা থেকে ২–৫ মিনিট দূরত্ব
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" /> সকাল ৯টা – রাত ৯টা (শনি থেকে বৃহস্পতি)
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" /> ফ্রি লেভেল ডায়াগনস্টিক ও স্টাডি অ্যাব্রড কাউন্সেলিং
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
