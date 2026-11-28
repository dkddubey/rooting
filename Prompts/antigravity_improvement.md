Redesign the application UI and user flow to make it **extremely simple, intuitive, and similar to a modern social networking website**.

The current registration and UI feel too complex. Simplify the entire experience without changing the core family-tree functionality.

## 1. Login should always be the starting point

When a user opens the application, **always show the Login page first**.

Do NOT show a complicated registration page or multiple options.

The Login page should have:

- Email or Phone Number input
- **Continue** button

### Login flow

1. User enters email/phone.
2. Check whether the email/phone already exists.
3. If the user exists:
   - Show the Password field.
   - Show **Login** button.
   - Allow the user to log in.
4. If the email/phone does NOT exist:
   - Do not show the password field.
   - Display a simple message such as:
     **"We couldn't find an account with this email/phone."**
   - Show:
     **"Create your profile"**
   - Clicking this should take the user to a very simple profile creation flow.

The user should never be forced through a complicated registration process.

## 2. New user registration should feel like creating a social-media profile

Registration should be short and easy.

Use a simple step-by-step flow rather than a large form.

Minimum information initially:

- First Name
- Last Name
- Email or Phone
- Password
- Profile Photo — optional
- Gender — optional if required by the existing application
- Date of Birth — optional if required for the family tree

After registration, take the user directly into their profile/family-tree experience.

Avoid asking for unnecessary information during registration.

Additional profile/family information can be added later.

The philosophy should be:

**"Create an account first. Complete your family profile later."**

## 3. Logged-in experience

Once the user successfully logs in, the application should behave like a **simple social networking website**.

The logged-in user should have a clean home page.

### Important rule

Once the user is logged in:

**DO NOT show:**

- Add User button
- Switch User button
- User selection dropdown
- Login/register buttons
- Complicated account controls

The only account-related action visible in the main UI should be:

**Logout**

The system should automatically know who the currently logged-in user is.

The user should never need to "switch user" manually.

## 4. Home page layout

The home page should be divided into **two main sections**:

### LEFT PANEL — Connections

The left panel should represent the user's social/family connections.

Display things such as:

- Family members
- Parents
- Grandparents
- Children
- Siblings
- Spouse
- Other connected relatives

This should feel similar to a social-media **Connections/Friends** section.

Keep it visually simple.

For example:

**Connections**

- 👤 Father
- 👤 Mother
- 👤 Brother
- 👤 Sister
- 👤 Spouse
- 👤 Son
- 👤 Daughter

Clicking a connection should open that person's profile/details.

The left panel should be scrollable if there are many connections.

## 5. MIDDLE PANEL — Family details

The middle section should contain the main content.

When the user selects a family member from the left panel, show that person's information in the middle.

For example:

**Rahul Sharma**

Profile photo

- Name
- Date of Birth
- Location
- Relationship to current user
- Other basic profile information

Below the profile information, show the person's family relationships.

### Ancestor Tree View

The most important component in the middle section should be a **simple ancestor tree view**.

For example:

```text
                    Grandfather
                         │
                    Grandmother
                         │
                       Father
                         │
                        Me
```

Or, where appropriate:

```text
                Grandfather ── Grandmother
                         │
                      Father
                         │
                        Me
```

The tree should be:

- Easy to understand
- Clean
- Minimal
- Visually attractive
- Interactive
- Easy to navigate

Clicking a person in the tree should open that person's profile/details.

Do NOT make the tree visually complicated.

## 6. Social-network style profile

Each person should have a simple profile similar to a social-media profile.

Example:

```text
[Profile Photo]

Rahul Sharma
Father

Born: 12 March 1955
Location: Ballia, Uttar Pradesh

Family
├── Father
├── Mother
├── Spouse
├── Children
└── Siblings
```

Users should be able to gradually complete their profile.

Avoid forcing users to enter every family detail during registration.

## 7. Simple navigation

Keep the main navigation extremely small.

Suggested navigation:

```text
Home
Connections
My Profile
Logout
```

Do not create a large navigation menu unless absolutely necessary.

The user's name/profile photo can appear in the top-right corner.

Clicking it can show:

- My Profile
- Settings
- Logout

But **Logout must remain easy to find**.

## 8. Remove unnecessary complexity

Review the existing application and simplify anything that makes the user experience confusing.

Specifically remove or redesign:

- Complex registration screens
- Multiple user-switching mechanisms
- Add User button after login
- Duplicate login controls
- Unnecessary navigation
- Complicated dashboards
- Excessive forms
- Too many buttons
- Technical terminology
- Unnecessary confirmation screens

The user should understand what to do without needing instructions.

## 9. Design principles

The UI should follow these principles:

**Simple**

**Clean**

**Social-media-like**

**Profile-centric**

**Family-centric**

**Mobile-friendly**

**Easy for non-technical users**

The application should feel closer to:

- Facebook-style profile/connections
- LinkedIn-style profile
- A modern family networking application

rather than an administrative/data-entry application.

## 10. Authentication state

Implement a proper authenticated user experience.

When the user is logged out:

```text
Login
   ↓
Enter Email/Phone
   ↓
Existing user?
   ├── YES → Password → Login
   │
   └── NO → Create Profile → Register → Login/Home
```

When the user is logged in:

```text
Home
 ├── Connections
 ├── My Profile
 ├── Family Tree
 └── Logout
```

The application must maintain the authenticated user session so that the user does not have to identify themselves again on every page.

## 11. Responsive design

The same simplified concept should work on:

- Desktop
- Tablet
- Mobile

On mobile, the two-panel layout can become:

```text
Top: Profile / Navigation

Connections
↓
Selected Profile
↓
Ancestor Tree
```

Use responsive components rather than creating a completely separate application.

## 12. Important UX requirement

The application should always answer these questions clearly for the user:

**Who am I logged in as?**

**Who are my family connections?**

**Whose profile am I viewing?**

**Where are my ancestors?**

**How do I return to my connections?**

**How do I logout?**

There should be no ambiguity around the currently logged-in user.

## 13. Do not over-engineer the UI

Prioritize usability over showing every available feature.

If an existing feature conflicts with this simpler design, keep the underlying functionality but hide unnecessary complexity from the normal user experience.

The goal is to make the application feel like a **simple family social network**, not a complex family-tree administration system.

### Final objective

Redesign the existing application so that a first-time user can:

1. Open the application.
2. Enter their email/phone.
3. Log in if they already have an account.
4. Easily create a profile if they are new.
5. Immediately see their family connections.
6. Select a person.
7. View that person's profile.
8. View the ancestor tree.
9. Navigate between family members naturally.
10. Logout easily.

**Keep the UI minimal, clean, intuitive, and social-media-like.**
