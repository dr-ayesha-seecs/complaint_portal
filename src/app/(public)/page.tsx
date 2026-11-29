import Link from "next/link";
import { CATEGORIES } from "@/lib/categories";
import { SLA } from "@/lib/sla";

export const revalidate = 60;

export default function HomePage() {
  const groups = [...new Set(CATEGORIES.map((item) => item.group))];
  return (
    <div className="wrap">
      <section className="hero">
        <div className="panel">
          <p className="eyebrow">Students Complaints Portal</p>
          <h1>A recorded way to raise a student complaint</h1>
          <hr className="gold-rule" />
          <p className="lede">
            Use this portal for teaching, assessment, fees, hostels, facilities, discrimination, ragging, harassment, access, or anything else that is getting in the way of your studies.
            You receive a tracking number immediately. You can follow the case without creating an account.
          </p>
          <div className="actions">
            <Link className="btn" href="/submit">
              File a complaint
            </Link>
            <Link className="btn secondary" href="/feedback">
              Give feedback
            </Link>
            <Link className="btn secondary" href="/track">
              Track a complaint
            </Link>
            <Link className="btn secondary" href="/procedure">
              Read the procedure
            </Link>
          </div>
        </div>
        <aside className="panel">
          <h2>What you can expect</h2>
          <ul>
            <li>An acknowledgement and a unique tracking number as soon as you submit.</li>
            <li>A response target of {SLA.standard.resolutionWorkingDays} working days for most complaints.</li>
            <li>Bullying, discrimination and harassment files are handled confidentially under the university&apos;s Anti-Bullying and Harassment Policy, with an investigation target of {SLA.harassment.inquiryCalendarDays} days.</li>
            <li>A way to ask for a review, and a clear rule against retaliation.</li>
          </ul>
          <p className="hint">Your name, programme, semester, email, and mobile number are required on every complaint for verification and will remain strictly confidential. Only the officers who need to act on the file can see them.</p>
        </aside>
      </section>

      <section className="section category-section">
        <h2>What you can complain about</h2>
        {groups.map((group) => (
          <div key={group} className="category-group">
            <h3>{group}</h3>
            <div className="choice-grid">
              {CATEGORIES.filter((item) => item.group === group).map((item) => (
                <Link key={item.id} className="card" href={`/submit?category=${item.id}`}>
                  <strong>{item.en}</strong>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </section>

      <section className="section category-section">
        <h2>Feedback, suggestions and thanks</h2>
        <p>
          Not everything is a complaint. Send a suggestion, thank a teacher or an office, or share how a course or a service could be better. It goes to the head of the department or office and to the Student Council. There is no deadline or escalation, and it is not a complaint. Your name and contact details are still required.
        </p>
        <p>
          <Link className="btn secondary" href="/feedback">
            Give feedback
          </Link>{" "}
          <Link href="/feedback/track">Check feedback you sent</Link>
        </p>
      </section>

      <section className="section grid-3">
        <article className="card">
          <h3>Confidential</h3>
          <p>The file is shared with the people who have to act on it: the chairperson, the dean, and the other officers responsible for the category you choose. It is not published.</p>
        </article>
        <article className="card">
          <h3>No retaliation</h3>
          <p>A complaint made in good faith must not affect your grades, class, hostel, scholarship, or any other university service. Report retaliation as a new complaint.</p>
        </article>
        <article className="card">
          <h3>You stay in control</h3>
          <p>Track the status with your tracking number and secret key. You can appeal an outcome, or withdraw a complaint. Keep the key. A member of staff can issue a new one after confirming your identity.</p>
        </article>
      </section>
    </div>
  );
}
