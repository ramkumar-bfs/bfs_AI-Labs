const cards = [
  {
    title: 'Railway',
    image:
      'https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=800&q=80',
  },
  {
    title: 'Interior',
    image:
      'https://images.unsplash.com/photo-1505691938895-1758d7feb511?auto=format&fit=crop&w=800&q=80',
  },
  {
    title: 'Mall',
    image:
      'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=800&q=80',
  },
  {
    title: 'Landscape',
    image:
      'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=800&q=80',
  },
]

const CardGrid = () => {
  return (
    <section className="card-section">
      <h2>ROTOMATION</h2>
      <div className="card-grid">
        {cards.map((card) => (
          <article className="card" key={card.title}>
            <img src={card.image} alt={card.title} />
            <div className="card-overlay">
              <span>{card.title}</span>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

export default CardGrid
