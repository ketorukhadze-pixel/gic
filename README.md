# GIC — ვებ-საიტი (GitHub + Vercel + Pages CMS)

ორენოვანი (ქართული / English) სტატიკური საიტი. პროექტებს მესამე პირი ამატებს **Pages CMS**-ის პანელიდან; ყოველი შენახვის შემდეგ Vercel საიტს ავტომატურად ხელახლა აწყობს (1–2 წუთი).

```
.pages.yml            ← Pages CMS-ის პარამეტრები (პანელში მხოლოდ „პროექტები“ ჩანს)
content/projects.json ← პროექტები (ამას ავსებს პანელი)
data/site.json        ← ტექსტები, მომსახურება, ფირები, კონტაქტი, სიახლეები
images/               ← პროექტების ფოტოები (პანელიდან ატვირთული ფოტოებიც აქ ინახება)
assets/               ← ლოგოები, ფირების სურათები, მთავარი ფოტო
src/                  ← აწყობის სკრიპტი, CSS, JS
vercel.json           ← Vercel-ის პარამეტრები
```

---

## 1. GitHub
1. github.com → **New repository** → სახელი, მაგ. `gic-website` → Private ან Public → Create.
2. ატვირთეთ ამ საქაღალდის **შიგთავსი** (არა ZIP): „uploading an existing file“ → გადაათრიეთ ფაილები → Commit.
   - ⚠️ Mac-ზე `.pages.yml` და `.gitignore` დამალული ფაილებია. Finder-ში **Cmd + Shift + .** აჩენს მათ — აუცილებლად ატვირთეთ `.pages.yml`.
   - ან გამოიყენეთ GitHub Desktop — ის დამალულ ფაილებსაც ტვირთავს.

## 2. Vercel
1. vercel.com → **Add New → Project** → აირჩიეთ `gic-website` რეპოზიტორია → **Deploy**.
   პარამეტრები `vercel.json`-იდან ავტომატურად იკითხება (Build: `node src/build.js`, Output: `dist`).
2. რამდენიმე წუთში საიტი გაიხსნება `gic-website.vercel.app`-ზე — შეამოწმეთ.

## 3. დომენი gic.com.ge (DNS — proservice.ge)
1. Vercel → პროექტი → **Settings → Domains** → დაამატეთ `gic.com.ge` და `www.gic.com.ge` (მთავრად აირჩიეთ `www.gic.com.ge`).
2. Vercel გაჩვენებთ ზუსტ ჩანაწერებს — ჩვეულებრივ:
   - `gic.com.ge` → **A** ჩანაწერი (IP, რომელსაც Vercel აჩვენებს)
   - `www` → **CNAME** (მნიშვნელობა, რომელსაც Vercel აჩვენებს)
3. proservice.ge-ს პანელში → დომენი → DNS მართვა:
   - წაშალეთ ძველი Google Sites-ის ჩანაწერები (`www` → `ghs.googlehosted.com` და Google-ის A ჩანაწერები);
   - ჩაწერეთ Vercel-ის ჩანაწერები.
   - ⚠️ **MX ჩანაწერებს (ფოსტა info@gic.com.ge) და TXT-ს (Google Search Console) არ შეეხოთ.** Nameserver-ებსაც ნუ შეცვლით — მხოლოდ A და CNAME.
4. DNS-ის განახლებას რამდენიმე წუთიდან რამდენიმე საათამდე სჭირდება. Vercel HTTPS-ს თავად ჩართავს.
5. Google Sites-ში: Settings → Custom domains → მოხსენით gic.com.ge.

## 4. Pages CMS (პროექტების პანელი)
1. გახსენით **app.pagescms.org** → Sign in with GitHub → დაუშვით Pages CMS-ის GitHub App თქვენს `gic-website` რეპოზიტორიაზე.
2. აირჩიეთ რეპოზიტორია → მარცხნივ გამოჩნდება **პროექტები**.
3. მესამე პირის მოწვევა **ელ-ფოსტით** (GitHub-ის ანგარიში არ სჭირდება): Pages CMS-ში რეპოზიტორიის **Collaborators** განყოფილება → შეიყვანეთ ელ-ფოსტა → Invite. მას ელ-ფოსტაზე შესვლის ბმული მოუვა.
   ის პანელში მხოლოდ პროექტებს და ფოტოებს ხედავს; კოდს და პარამეტრებს ვერ შეცვლის.

### ახალი პროექტის დამატება (რედაქტორისთვის)
1. app.pagescms.org → **პროექტები** → სიის ბოლოს დამატების ღილაკი (**+ / Add**).
2. შეავსეთ: სათაური (ქართ. / English), **თარიღი** (დღევანდელი — მაშინ პროექტი საიტზე პირველი გამოჩნდება), მთავარი ფოტო, აღწერა, ფირის ტიპი, ფართობი.
3. **Save** → 1–2 წუთში პროექტი საიტზე ჩანს ორივე ენაზე.
   - ინგლისური ველები თუ ცარიელია, ინგლისურ გვერდზე ქართული ტექსტი გამოჩნდება.
   - ფოტოები სასურველია 3 MB-მდე. საიტი მათ ავტომატურად აპატარავებს.
   - პროექტის დროებით დამალვა: „დამალვა საიტიდან“ ✓.

## 5. Google (Search Console)
- Search Console-ში domain property უკვე ვერიფიცირებულია — TXT ჩანაწერი არ წაშალოთ.
- Sitemaps → დაამატეთ `https://www.gic.com.ge/sitemap.xml`.
- URL Inspection → მთავარი გვერდი → Request indexing.
- ყველა გვერდს აქვს სათაური, აღწერა, ka/en hreflang და Google-ისთვის კომპანიის მონაცემები (LocalBusiness).

## 6. სხვა ტექსტების შეცვლა
მომსახურება, ფირების აღწერები, კონტაქტი, სიახლეები — `data/site.json` (GitHub-ში ფაილზე ✏️ → შეცვლა → Commit). Vercel ავტომატურად განაახლებს.

## ლოკალურად გაშვება (არასავალდებულო)
```
node src/build.js
npx serve dist
```
