import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import type { LiveShow } from "../types";
import Icon from "../component/Icon";
import ShowCard from "../component/ShowCard";
import Modal from "../component/Modal";
import { Pine } from "../component/Icon";
import { faq } from "../data/shows";
import { getShows, showMonth } from "../api/shows";
import { clean, money, dateFormat, timeFormat } from "../utils/format";

export default function HomePage() {
  const [query, setQuery] = useState("");
  const [month, setMonth] = useState("all");
  const [shows, setShows] = useState<LiveShow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [visible, setVisible] = useState(3);
  const [selected, setSelected] = useState<LiveShow | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    setLoading(true);
    setError("");
    setShows([]);
    getShows(controller.signal)
      .then((data) => { if (active) setShows(data); })
      .catch(() => {
        if (active) setError("Không tải được lịch diễn. Vui lòng kiểm tra kết nối và thử lại.");
      })
      .finally(() => {
        window.clearTimeout(timeout);
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [attempt]);

  const months = useMemo(() => [...new Set(shows.map((show) => showMonth(show.date)))].sort(), [shows]);

  const filtered = useMemo(
    () =>
      shows.filter(
        (show) =>
          (month === "all" || showMonth(show.date) === month) &&
          clean(`${show.name} ${show.place} ${show.text}`).includes(
            clean(query),
          ),
      ),
    [shows, query, month],
  );

  function reset() {
    setQuery("");
    setMonth("all");
    setVisible(3);
  }
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    document.getElementById("shows")?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <>
      <main id="main">
        <section
          id="home"
          className="hero container"
          aria-labelledby="hero-title"
        >
          <img
            src="/images/hero.jpg"
            alt="Biển ánh sáng và khán giả trong một đêm nhạc trực tiếp"
            className="hero-image"
            fetchPriority="high"
            width="2000"
            height="1333"
          />
          <div className="hero-shade" />
          <div className="hero-content">
            <span className="eyebrow hero-eyebrow">
              <span className="sparkle">✦</span> NƠI ÂM NHẠC VÀ CẢM XÚC GẶP NHAU
            </span>
            <h1 id="hero-title">
              Hẹn nhau ở<br />
              một miền <em>âm nhạc.</em>
            </h1>
            <p>
              Giữa thành phố mộng mơ, có một nơi để bạn
              <br className="desktop-break" /> lắng nghe, ngân nga và giữ lại
              những điều đẹp đẽ.
            </p>
            <a className="button button-primary hero-cta" href="#shows">
              <Icon name="ticket" />
              Khám phá lịch diễn
            </a>
            <div className="hero-meta">
              <span>
                <Icon name="pin" size={17} />
                Đà Lạt, Việt Nam
              </span>
              <span className="hero-meta-line" />
              <span>
                <Icon name="music" size={17} />
                Live music & cảm xúc
              </span>
            </div>
          </div>
          <div className="hero-note">
            <span className="sound-bars">
              <i />
              <i />
              <i />
              <i />
              <i />
            </span>
            <div>
              Một chỗ ngồi.
              <br />
              <strong>Ngàn cảm xúc.</strong>
            </div>
          </div>
          <span className="hero-image-note">
            Ảnh minh họa không gian âm nhạc
          </span>
        </section>

        <div className="container search-wrap">
          <form
            className="search-bar"
            onSubmit={search}
            role="search"
            aria-label="Tìm chương trình"
          >
            <div className="search-field">
              <Icon name="search" size={23} />
              <div>
                <label htmlFor="show-search">Bạn muốn nghe gì?</label>
                <input
                  id="show-search"
                  type="search"
                  placeholder="Tìm tên chương trình, địa điểm…"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setVisible(3);
                  }}
                />
              </div>
            </div>
            <div className="month-field">
              <Icon name="calendar" size={23} />
              <div>
                <label htmlFor="month">Thời gian</label>
                <div className="select-wrap">
                  <select
                    id="month"
                    value={month}
                    onChange={(e) => {
                      setMonth(e.target.value);
                      setVisible(3);
                    }}
                  >
                    <option value="all">Tất cả thời gian</option>
                    {months.map((value) => (
                      <option key={value} value={value}>Tháng {value.slice(5)} / {value.slice(0, 4)}</option>
                    ))}
                  </select>
                  <Icon name="chevron" size={18} />
                </div>
              </div>
            </div>
            <button
              type="submit"
              className="button button-primary search-button"
            >
              <Icon name="search" size={18} />
              Tìm đêm nhạc
            </button>
          </form>
        </div>

        <section
          className="section container shows-section"
          id="shows"
          aria-labelledby="shows-title"
        >
          <div className="section-heading">
            <div>
              <span className="eyebrow">
                <span className="small-line" />
                LÊN LỊCH CHO MỘT CUỘC HẸN
              </span>
              <h2 id="shows-title">
                Đêm nhạc <em>sắp tới</em>
              </h2>
            </div>
            <p>
              Chọn một giai điệu bạn yêu.
              <br />
              Phần còn lại, để âm nhạc kể.
            </p>
          </div>
          <div className="filter-row">
            <span className="result-count" aria-live="polite">
              {loading ? "Đang tải lịch diễn…" : error ? "Lịch diễn chưa tải được" : `${filtered.length} suất diễn`}
            </span>
          </div>
          {loading ? (
            <div className="empty-state" role="status">Đang tải lịch diễn…</div>
          ) : error ? (
            <div className="empty-state" role="alert">
              <h3>Chưa tải được lịch diễn</h3>
              <p>{error}</p>
              <button className="button button-outline" onClick={() => setAttempt((value) => value + 1)}>Thử lại</button>
            </div>
          ) : filtered.length ? (
            <div className="show-grid">
              {filtered.slice(0, visible).map((show) => (
                <ShowCard key={show.id} show={show} onOpen={setSelected} />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <div className="empty-icon">
                <Icon name="search" size={30} />
              </div>
              <h3>{shows.length ? "Chưa tìm thấy cuộc hẹn phù hợp" : "Chưa có lịch diễn sắp tới"}</h3>
              <p>{shows.length ? "Thử một tên khác hoặc chọn lại thời gian nhé." : "Lịch diễn mới sẽ được cập nhật tại đây."}</p>
              {shows.length > 0 && <button className="button button-outline" onClick={reset}>
                Xóa bộ lọc
              </button>}
            </div>
          )}
          <div className="more-shows">
            {filtered.length > visible ? (
              <button
                className="button button-outline"
                onClick={() => setVisible(visible + 3)}
              >
                Xem thêm lịch diễn
                <Icon name="chevron" size={18} />
              </button>
            ) : (
              filtered.length > 0 && (
                <p>
                  Đã hiển thị tất cả suất diễn
                  {(query || month !== "all") && (
                    <>
                      {" "}
                      ·{" "}
                      <button className="text-button" onClick={reset}>
                        Xóa bộ lọc
                      </button>
                    </>
                  )}
                </p>
              )
            )}
          </div>
        </section>

        <section
          className="space-section"
          id="space"
          aria-labelledby="space-title"
        >
          <div className="container space-grid">
            <div className="space-visual">
              <img
                src="/images/live.jpg"
                alt="Khán giả cùng tận hưởng ánh sáng và âm nhạc tại sân khấu"
                width="900"
                height="600"
                loading="lazy"
              />
              <div className="space-image-shade" />
              <span className="space-caption">
                <Icon name="music" size={16} /> Mỗi giai điệu, một kỷ niệm
              </span>
              <div className="space-stamp">
                <Pine />
                <span>
                  music
                  <br />& memories
                </span>
              </div>
            </div>
            <div className="space-content">
              <span className="eyebrow">
                <span className="small-line" />
                MỘT NƠI ĐỂ THUỘC VỀ
              </span>
              <h2 id="space-title">
                Không chỉ là nghe.
                <br />
                Là <em>cảm nhận.</em>
              </h2>
              <p>
                Có những bài hát, phải nghe giữa một khoảng trời thật rộng. Có
                những khoảnh khắc, chỉ muốn giữ lại cùng người mình thương.
              </p>
              <p>
                Lululola là lời hẹn dành cho những tâm hồn yêu nhạc — cùng chậm
                lại, cùng hát lên và mang về một chút bình yên.
              </p>
              <div className="space-points">
                <span>
                  <span className="point-icon">
                    <Icon name="music" />
                  </span>
                  Giai điệu gần gũi
                </span>
                <span>
                  <span className="point-icon">
                    <Icon name="heart" />
                  </span>
                  Khoảnh khắc đáng nhớ
                </span>
                <span>
                  <span className="point-icon">
                    <Icon name="leaf" />
                  </span>
                  Cảm hứng từ Đà Lạt
                </span>
              </div>
              <a href="#shows" className="text-link">
                Tìm cuộc hẹn của bạn
                <span className="link-underline" />
              </a>
            </div>
          </div>
        </section>

        <section
          id="faq"
          className="section container faq-section"
          aria-labelledby="faq-title"
        >
          <div className="faq-intro">
            <span className="eyebrow">
              <span className="small-line" />
              TRƯỚC KHI MÌNH GẶP NHAU
            </span>
            <h2 id="faq-title">
              Bạn hỏi,
              <br />
              <em>Lulu trả lời.</em>
            </h2>
            <p>
              Một vài điều nhỏ để cuộc hẹn
              <br />
              với âm nhạc thêm trọn vẹn.
            </p>
          </div>
          <div className="faq-list">
            {faq.map((item, index) => (
              <div
                className={`faq-item ${openFaq === index ? "faq-open" : ""}`}
                key={item.question}
              >
                <h3>
                  <button
                    id={`faq-button-${index}`}
                    aria-expanded={openFaq === index}
                    aria-controls={`faq-answer-${index}`}
                    onClick={() => setOpenFaq(openFaq === index ? null : index)}
                  >
                    {item.question}
                    <Icon
                      name={openFaq === index ? "minus" : "plus"}
                      size={18}
                    />
                  </button>
                </h3>
                <div
                  id={`faq-answer-${index}`}
                  role="region"
                  aria-labelledby={`faq-button-${index}`}
                  hidden={openFaq !== index}
                >
                  <p>{item.answer}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="last-note container">
          <span className="last-note-star">✦</span>
          <div>
            <p>Để dành một buổi chiều.</p>
            <h2>
              Cho mình một đêm <em>thật đáng nhớ.</em>
            </h2>
          </div>
          <a className="button button-primary" href="#shows">
            <Icon name="calendar" size={18} />
            Xem lịch diễn
          </a>
        </section>
      </main>
      {selected && (
        <Modal
          title={selected.name}
          onClose={() => setSelected(null)}
          className="show-modal"
        >
          <img
            className="modal-image"
            src={selected.image}
            alt={selected.imageAlt}
            onError={(event) => {
              if (!event.currentTarget.src.endsWith("/images/live.jpg")) {
                event.currentTarget.src = "/images/live.jpg";
                event.currentTarget.alt = "Ảnh minh họa không gian âm nhạc";
              }
            }}
          />
          <div className="modal-body">
            <span className="eyebrow">
              THÔNG TIN SUẤT DIỄN
            </span>
            <h3>{selected.name}</h3>
            <p className="modal-description">{selected.text}</p>
            <div className="modal-facts">
              <p>
                <Icon name="calendar" />
                {dateFormat.format(new Date(selected.date))} ·{" "}
                {timeFormat.format(new Date(selected.date))}
              </p>
              <p>
                <Icon name="pin" />
                {selected.place}{selected.address && ` · ${selected.address}`}
              </p>
              <p>
                <Icon name="ticket" />
                {selected.price === null ? "Giá vé chưa công bố" : <>Giá từ <strong>{money.format(BigInt(selected.price))}</strong></>}
              </p>
            </div>
            <div className="booking-note">
              <Icon name="sun" size={20} />
              <p>
                Chức năng đăng nhập, chọn ghế và thanh toán sẽ được bổ sung
                ở bước tiếp theo. Hệ thống ngừng nhận đơn mới trước giờ diễn 2 tiếng.
              </p>
            </div>
            <button
              className="button button-primary modal-done"
              onClick={() => setSelected(null)}
            >
              Tiếp tục khám phá
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
