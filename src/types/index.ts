// ── Employee ──────────────────────────────────────────────────
export type Role            = 'SUPERADMIN' | 'ADMIN' | 'EMPLOYEE'
export type SalaryForm      = 'MAN' | 'TIM'
export type ThemePreference = 'LIGHT' | 'DARK' | 'SYSTEM'
export type FeatureKey      = 'vacation' | 'timeReport'

export interface EmployeeFeatures {
  vacation:   boolean
  timeReport: boolean
}

export interface OnboardingInfo {
  allergies:     string | null
  tShirtSize:    string | null
  dietaryPrefs:  string | null
  hoodieSize:    string | null
  drinksAlcohol: boolean | null
}

export interface Employee {
  id:                     string
  email:                  string
  role:                   Role
  isActive:               boolean
  terminationDate:        string | null
  employmentEndDate:      string | null
  createdAt:              string
  profile:                EmployeeProfile | null
  salaryForm:             SalaryForm | null
  fortnoxEmployeeId:      string | null
  fortnoxCreateError:     string | null
  theme:                  ThemePreference | null
  features?:              EmployeeFeatures
  onboardingFormComplete: boolean
}

export interface EmployeeProfile {
  firstName:          string
  lastName:           string
  phone:              string | null
  address:            string | null
  emergencyContact:   string | null
  avatarUrl:          string | null
  startDate:          string | null
  birthDate:          string | null
  jobTitle:           string | null
  fortnoxEmployeeId:  string | null
}

export interface InviteEmployeeRequest {
  firstName:       string
  lastName:        string
  email:           string
  jobTitle?:       string
  role:            'ADMIN' | 'EMPLOYEE'
  salaryForm:      SalaryForm
  startDate:       string | null
  employmentDate:  string | null
}


export interface Education {
  id:          string
  institution: string
  degree:      string
  field:       string
  startYear:   number
  endYear:     number | null
  description: string | null
}

// ── Vacation ──────────────────────────────────────────────────
export type VacationStatus = 'PENDING' | 'APPROVED' | 'REJECTED'

export interface VacationRequest {
  id:           string
  employeeId:   string
  employeeName: string
  startDate:    string
  endDate:      string
  daysCount:    number
  status:       VacationStatus
  reviewedBy:   string | null
  reviewedAt:   string | null
  createdAt:    string
}

export interface VacationDto {
  id:               string
  employeeId:       string
  employeeName:     string
  employeeInitials: string
  employeeAvatarUrl: string | null
  startDate:        string
  endDate:          string
  daysCount:        number
  status:           'PENDING' | 'APPROVED' | 'REJECTED'
  reason:           string | null
  rejectionReason:  string | null
  reviewedBy:       string | null
  reviewedAt:       string | null
  createdAt:        string
  usedDays:         number
  remainingDays:    number
  totalDays:        number
}

export interface VacationSummaryDto {
  pending:  number
  approved: number
  rejected: number
}

export interface SubmitVacationRequest {
  startDate: string
  endDate:   string
  reason:    string
}

export interface ReviewVacationRequest {
  approved:        boolean
  rejectionReason?: string | null
}

// ── Notes ─────────────────────────────────────────────────────
export interface NoteDto {
  id:                 string
  content:            string
  createdAt:          string
  createdByName:      string
  createdByAvatarUrl: string | null
  taggedEmployeeId:   string | null
  taggedEmployeeName: string | null
}

export interface CreateNoteRequest {
  entityType:        'CLIENT' | 'EMPLOYEE'
  entityId:          string
  content:           string
  taggedEmployeeId?: string | null
}

// ── Skills ────────────────────────────────────────────────────
export interface SkillDto {
  id:   string
  name: string
}

// ── Benefits ──────────────────────────────────────────────────
export interface BenefitDto {
  id:          string
  name:        string
  description: string | null
}

// ── CRM ───────────────────────────────────────────────────────
export type ClientStatus = 'ACTIVE' | 'PROSPECT' | 'INACTIVE'
export type AssignmentStatus = 'ACTIVE' | 'ENDED'

export interface Client {
  id:           string
  companyName:  string
  contactName:  string | null
  contactEmail: string | null
  phone:        string | null
  orgNumber:    string | null
  status:       ClientStatus
  createdAt:    string
}

export interface Assignment {
  id:          string
  employeeId:  string
  clientId:    string
  companyName: string
  projectName: string
  startDate:   string
  endDate:     string | null
  status:      AssignmentStatus
}

export interface ClientDto {
  id:                    string
  companyName:           string
  contactName:           string | null
  contactEmail:          string | null
  phone:                 string | null
  orgNumber:             string | null
  status:                'ACTIVE' | 'PROSPECT' | 'INACTIVE'
  fortnoxCustomerNumber: string | null
  createdAt:             string
}

export interface NewClientDto {
  companyName:  string
  orgNumber:    string | null
  contactName:  string | null
  contactEmail: string | null
  phone:        string | null
  status:       'ACTIVE' | 'PROSPECT'
}

export interface CreateAssignmentRequest {
  employeeId:  string
  clientId?:   string
  newClient?:  NewClientDto
  projectName: string
  startDate:   string
  endDate?:    string
  hourlyRate:  number
}

export interface UpdateClientRequest {
  companyName:           string
  contactName:           string | null
  contactEmail:          string | null
  phone:                 string | null
  orgNumber:             string | null
  status:                'ACTIVE' | 'PROSPECT' | 'INACTIVE'
  fortnoxCustomerNumber: string | null
}

// ── Placements ────────────────────────────────────────────────
export interface AssignmentDto {
  id:          string
  employeeId:  string
  fullName:    string
  initials:    string
  jobTitle:    string | null
  avatarUrl:   string | null
  clientId:    string
  companyName: string
  projectName: string
  startDate:   string
  endDate:     string | null
  status:      'ACTIVE' | 'ENDING_SOON' | 'ENDED'
  hourlyRate:  number | null
}

export interface ClientGroupDto {
  clientId:        string
  companyName:     string
  clientStatus:    string
  assignmentCount: number
  assignments:     AssignmentDto[]
}

export interface UnplacedDto {
  employeeId:       string
  fullName:         string
  initials:         string
  jobTitle:         string | null
  avatarUrl:        string | null
  lastPlacedClient: string | null
  lastPlacedDate:   string | null
}

export interface PlacementViewDto {
  clientGroups:       ClientGroupDto[]
  unplaced:           UnplacedDto[]
  totalPlaced:        number
  totalUnplaced:      number
  endingSoon:         number
  totalActiveClients: number
}

// ── Hub ───────────────────────────────────────────────────────
export interface NewsPost {
  id:          string
  title:       string
  body:        string
  authorName:  string
  publishedAt: string
  pinned:      boolean
}

export interface CompanyEvent {
  id:          string
  title:       string
  description: string | null
  location:    string | null
  eventDate:   string
  endDate:     string | null
  allDay:      boolean
  createdBy:   string
}

export interface NewsPostDto {
  id:             string
  title:          string
  body:           string
  authorName:     string
  authorInitials: string
  publishedAt:    string | null
  createdAt:      string
  pinned:         boolean
  hasImage:       boolean
  category:       string | null
}

export interface NewsPostDetailDto extends NewsPostDto {
  coverImageUrl: string | null
}

export interface NewsListDto {
  content:       NewsPostDto[]
  totalElements: number
  totalPages:    number
  page:          number
  size:          number
}

export interface EventDto {
  id:                   string
  title:                string
  description:          string | null
  location:             string | null
  eventDate:            string
  endDate:              string | null
  registrationDeadline: string | null
  startTime:            string | null
  endTime:              string | null
  allDay:               boolean
  createdBy:            string
  authorName:           string | null
  myRsvpStatus:         RsvpStatus | null
}


export interface CreateEventRequest {
  title:                string
  description:          string | null
  location:             string | null
  eventDate:            string
  endDate:              string | null
  registrationDeadline: string | null
  startTime:            string | null
  endTime:              string | null
  allDay:               boolean
}

// ── Categories ────────────────────────────────────────────────
export type CategoryType = 'NEWS' | 'FAQ' | 'EVENT'

export interface Category {
  id:        string
  name:      string
  type:      CategoryType
  createdAt: string
}

export interface CreateCategoryRequest {
  name: string
  type: CategoryType
}

export interface OnboardingSettings {
  welcomeMessage:           string | null
  requireProfileCompletion: boolean
  checklistItems:           string[]
}

// ── FAQ ───────────────────────────────────────────────────────
export interface FaqItem {
  id:        string
  question:  string
  answer:    string
  category:  string | null
  sortOrder: number
  createdAt: string
}

export interface CreateFaqRequest {
  question: string
  answer:   string
  category: string | null
}

// ── RSVP ──────────────────────────────────────────────────────
export type RsvpStatus = 'GOING' | 'NOT_GOING' | 'MAYBE'

export interface EventRsvpDto {
  myRsvp:      RsvpStatus | null
  goingCount:  number
  maybeCount:  number
  notGoingCount: number
}

export interface EventAttendeeDto {
  id:            string
  name:          string
  avatarUrl:     string | null
  dietaryPrefs:  string | null
  allergies:     string | null
  drinksAlcohol: boolean | null
}

export interface EventAttendeesDto {
  going:        EventAttendeeDto[]
  maybe:        EventAttendeeDto[]
  notGoing:     EventAttendeeDto[]
  notResponded: EventAttendeeDto[]
}

// ── Candidate pipeline ────────────────────────────────────────
export interface CandidateDto {
  id:        string
  name:      string
  role:      string
  email:     string | null
  phone:     string | null
  notes:     string | null
  stage:     number
  createdAt: string
}

export interface CreateCandidateRequest {
  name:  string
  role:  string
  email: string | null
  phone: string | null
  notes: string | null
  stage: number
}

export interface PatchCandidateRequest {
  name?:  string
  role?:  string
  email?: string | null
  phone?: string | null
  notes?: string | null
  stage?: number
}

// ── Time Reports ──────────────────────────────────────────────
export type DayType =
  | 'NORMAL'
  | 'INTERNAL'
  | 'SICK'
  | 'VACATION'
  | 'VAB'
  | 'PARENTAL'
  | 'PATERNITY'
  | 'LEAVE'
  | 'PERMISSION'
  | 'RED_DAY'
export type InternalType = 'CONFERENCE' | 'EDUCATION' | 'MEETING'
export type TimeReportStatus = 'DRAFT' | 'LOCKED'

export interface TimeEntryDto {
  id:           string
  entryDate:    string
  hours:        number
  dayType:      DayType
  internalType: InternalType | null
  note:         string | null
}

export interface TimeReportDto {
  id:                   string
  employeeId:           string
  employeeName:         string
  employeeInitials:     string
  fortnoxArticleNumber: number
  year:                 number
  month:                number
  status:               TimeReportStatus
  totalHours:           number | null
  billableHours:        number | null
  lockedAt:             string | null
  fortnoxInvoiceId:     string | null
  sentToFortnoxAt:      string | null
  salarySubmittedAt:    string | null
  salarySubmitError:    string | null
  internalHours:        number | null
  entries:              TimeEntryDto[]
}

export interface EntryInput {
  entryDate:    string
  hours:        number
  dayType:      DayType
  internalType: InternalType | null
  note?:        string
}

export interface UpdateEntriesRequest {
  entries: EntryInput[]
}

export interface PayrollSummaryDto {
  reportId:             string | null
  employeeId:           string
  fullName:             string
  initials:             string
  fortnoxArticleNumber: number
  jobTitle:             string | null
  billableHours:        number | null
  internalHours:        number | null
  sickHours:            number | null
  vabHours:             number | null
  totalAbsenceHours:    number | null
  hourlyRate:           number | null
  totalAmount:          number | null
  status:               TimeReportStatus | 'MISSING'
  fortnoxInvoiceId:     string | null
  sentToFortnoxAt:      string | null
  salarySubmittedAt:    string | null
  salarySubmitError:    string | null
}

export interface MonthSummaryDto {
  year:            number
  month:           number
  employees:       PayrollSummaryDto[]
  lockedEmployees: PayrollSummaryDto[]
  lockedCount:     number
  draftCount:      number
  missingCount:    number
  totalAmount:     number
}

export interface FortnoxConnectionDto {
  connected:        boolean
  organisationName: string | null
  connectedAt:      string | null
  tokenExpiresAt:   string | null
  scope:            string | null
}

// ── API responses ─────────────────────────────────────────────
export interface ApiResponse<T> {
  success: boolean
  data:    T
  message: string | null
}

export interface PageResponse<T> {
  content:       T[]
  totalElements: number
  totalPages:    number
  page:          number
  size:          number
}

// ── Hardware ───────────────────────────────────────────────────
export interface EmployeeHardware {
  id:           string
  type:         string
  name:         string
  serialNumber: string | null
  purchaseDate: string | null
}

export interface CreateHardwareRequest {
  type:         string
  name:         string
  serialNumber: string | null
  purchaseDate: string | null
}

// ── Interviews ────────────────────────────────────────────────
export type InterviewStatus  = 'BOOKED' | 'AWAITING_FEEDBACK' | 'COMPLETED'
export type InterviewOutcome = 'SUCCESSFUL' | 'DECLINED_BY_CLIENT' | 'CONSULTANT_DECLINED' | 'NO_RESPONSE'

export interface InterviewCommentDto {
  id:         string
  authorName: string
  content:    string
  createdAt:  string
}

export interface InterviewDto {
  id:                  string
  clientId:            string
  clientName:          string
  employeeId:          string
  employeeName:        string
  employeeJobTitle:    string | null
  employeeAvatarUrl:   string | null
  scheduledAt:         string
  location:            string
  position:            string | null
  interviewerName:     string | null
  interviewerRole:     string | null
  status:              InterviewStatus
  outcome:             InterviewOutcome | null
  confirmationSent:    boolean
  comments:            InterviewCommentDto[]
  createdAt:           string
}

export interface CreateInterviewRequest {
  clientId:         string
  employeeId:       string
  scheduledAt:      string
  location:         string
  position:         string
  interviewerName:  string
  interviewerRole:  string
  sendConfirmation: boolean
}

export interface UpdateInterviewRequest {
  scheduledAt?:     string
  location?:        string
  position?:        string
  interviewerName?: string
  interviewerRole?: string
}

export interface CompleteInterviewRequest {
  outcome: InterviewOutcome
  comment: string
}

export interface AddInterviewCommentRequest {
  content: string
}

// ── Year plan ─────────────────────────────────────────────────
export type YearPlanCategory = 'EVENT' | 'MEETUP' | 'LUNCH' | 'SOCIAL_MEDIA' | 'GENERAL'

export interface YearPlanActivityDto {
  id:                   string
  year:                 number
  month:                number
  title:                string
  category:             YearPlanCategory
  startDate:            string | null
  endDate:              string | null
  dateLabel:            string | null
  description:          string | null
  responsible:          string | null
  createdAt:            string
  registrationDeadline: string | null
}

export interface CreateYearPlanActivityRequest {
  year:                  number
  month:                 number
  title:                 string
  category:              YearPlanCategory
  startDate?:            string | null
  endDate?:              string | null
  dateLabel?:            string | null
  description?:          string | null
  responsible?:          string | null
  registrationDeadline?: string | null
}

export interface UpdateYearPlanActivityRequest {
  title?:                string
  category?:             YearPlanCategory
  startDate?:            string | null
  endDate?:              string | null
  dateLabel?:            string | null
  description?:          string | null
  responsible?:          string | null
  registrationDeadline?: string | null
}
