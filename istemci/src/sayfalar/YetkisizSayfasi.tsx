import { Link } from 'react-router';

export function YetkisizSayfasi() {
  return (
    <section className="tam-ortala">
      <p className="buyuk-kod">403</p>
      <h1>Bu sayfaya erişim yetkiniz yok</h1>
      <Link to="/" className="dugme">Ana sayfaya dön</Link>
    </section>
  );
}
