import { PrismaClient, EmploymentType, EmployeeStatus } from '../../src/generated/prisma';

export async function seedUsers(prisma: PrismaClient) {
  const rawData = `1	C-US9165	Ananya Kurukundu	ananyak@systechusa.com		
2	E-IN1662	Gopuraj Selvam	gopurajs@systechusa.com	Practices - Business Analytics	Lead
3	E-IN1501	Jakeer Ahamed Shaik	jakeers@systechusa.com	Products - Product Engineering	Product Engineer
4	E-IN1509	Jamal Anwar Gulam Mohideen	jamalg@systechusa.com	Practices - Data Engineering	Consultant
5	E-IN1091	JanakiRaman Sekar	janakis1@systechusa.com	Practices - Business Analytics	Senior Consultant
6	E-IN1200	Lakshmi Narayanaswamy	lakshmin@systechusa.com	Practices - Support-CSO	Asst Manager - TMG
7	E-IN1073	Mohamed Fazil Jawahar Ali	mohamedj@systechusa.com	Practices - Business Analytics	Lead
8	E-IN1494	Mukundan Kalyanaraman	mukundank@systechusa.com	Products - Product Engineering	Manager, QA Practice
9	E-IN1210	Seeni Sheik Mohamed Jabarullakan	seenij@systechusa.com	Products - Product Engineering	Lead Product Engineer
10	E-IN1416	Subhrajyoti Podder	subhrajyotip@systechusa.com	Products - Product Engineering	Product Cloud Engineer
11	E-CA003	Sudarshan Ravi Chakravarthy	sudarshanc@systechusa.com	Business Intelligence Group	Business Intelligence Analyst
12	E-IN0166	Suresh Nahar	suresh@systechusa.com	Support - Finance	Director - Finance & Operations
13	E-IN0170	Suresh Babu Perumal	Sureshbabup@systechusa.com	Support - Finance	Director - Finance
14	E-US9145	Sandaru Parami Sathyangi	sandarup@systechusa.com	Products - Product Engineering	UX/UI Lead
15	E-IN1351	Amirthavarshani Kaliamoorthy	amirthavarshanik@systechusa.com	Products - Product Engineering	Product Lead QA Engineer
16	E-IN1315	Dhushyanth Mathimaran	dhushyanthm@systechusa.com	Practices - Data Engineering	Senior Consultant
17	E-IN1436	Divith Dapnith Newton	divithn@systechusa.com	Practices - Data Engineering	Consultant
18	E-IN1508	Dravid Kumar	dravidb@systechusa.com	Practices - Data Engineering	Senior Consultant
19	E-IN1223	Gopichandu Nannapaneni	gopichandun@systechusa.com	Practices - Data Engineering	Senior Consultant
20	E-IN1046	Janani Irudayaraj	jananii@systechusa.com	Practices - Business Analytics	Senior Consultant
21	E-US0472	Karthik VS	karthiknarayananv@systechusa.com	Business Intelligence Group	Business Intelligence Analyst
22	E-US0429	Parthasarathy Annadi Venkatanarayana	parthasarathya@systechusa.com	Business Intelligence Group	Business Intelligence Analyst
23	E-IN1602	Payal Kothari	payalk@systechusa.com	Support - Finance	Assistant Manager - Finance & Immigration
24	E-IN1141	Rathi Meena Kathiravan	rathimeenak@systechusa.com	Practices - Data Engineering	Senior Consultant
25	E-IN1116	Sandhya Thirunavukarasu	sandhyat@systechusa.com	Practices - Business Analytics	Consultant
26	E-IN1518	Sathiha Banu Mohamed Ali Jinnah	sathiham@systechusa.com	Practices - Business Analytics	Consultant
27	E-US0415	Swaminathan Sakthivel Kumar	swaminathans@systechusa.com	Business Intelligence Group	Business Intelligence Analyst
28	E-IN1520	Venumadhav Kothamasu	venumadhavk@systechusa.com	Practices - Data Engineering	Consultant
29	E-IN1294	Vibranarayanan Ramkumar	vibranarayananr@systechusa.com	Practices - Data Engineering	Senior Consultant
30	E-IN0709	Anand Venkatesh Pandian	AnandP@Systechusa.com	Practices - App Development	Manager, App Development Practice
31	E-IN1652	Manojkumar Raman	manojkumarr@systechusa.com	Practices - Data Engineering	Associate
32	E-IN1655	Sneha Vetrivelan	snehav@systechusa.com	Practices - Data Engineering	Associate
33	E-IN1657	Saran Shanmugam	sarans@systechusa.com	Support - Finance	Senior Executive - Finance
34	E-IN1668	Gaurav Sarma	gauravs@systechusa.com	Practices - AI/ML	Junior Data Scientist
35	C-US9150	Zahir Shaik	zahirs@systechusa.com		contractor
36	E-IN1673	Arshad Ahamed Mohamad Maidhin	arshadm@systechusa.com	Practices - Data Engineering	Trainee
37	E-IN1679	Jeffina Meyappan	jeffinam@systechusa.com	Practices - Business Analytics	Trainee
38	E-IN1689	Vignesh Kumar Sri Chinnaiah	vigneshkumars@systechusa.com	Practices - Data Engineering	Trainee
39	E-IN1672	Shiporal Shiny David Jonas	shiporald@systechusa.com	Practices - Data Engineering	Consultant
40	E-IN1695	Aswin Kumar Ramesh	aswinr@systechusa.com	Customer oriented - Migration Engineering	Trainee
41	E-IN1696	Giridharan Mathivanan	giridharanm@systechusa.com	Customer oriented - Migration Engineering	Trainee
42	C-US9153	Sai Chandu Karna	saik@systechusa.com	Practices	Data engineer
43	E-IN1708	Gayathri Kannan	gayathrik1@systechusa.com	Practices - Business Analytics	Senior Consultant
44	E-IN1667	Balaji Vindalacheruvu Subramanian	balajis@systechusa.com	Practices - Practices	Vice President, Practices
45	E-UA0004	Rajkumar Kuppusamy	rajkumark@systechmena.com	Sales & Delivery	Regional Manager - Sales & Delivery
46	E-US9160	Ashalatha Puthalapattu	ashalathap@systechusa.com	Practices - Data Engineering	Consultant
47	E-IN1712	Karthick Krishnan	karthickk@systechusa.com	Practices - Business Analytics	Senior Consultant
48	E-IN1715	Nithiyanandham Vijayakumar	nithiyanandhamv@systechusa.com	Practices - Data Engineering	Senior Consultant
49	C-US9158	Jaya Selvaraj	jayas@systechusa.com		
50	C-US9156	Karthik Marupakla	karthikm@systechusa.com		
51	E-US0489	Srinivasan Kannan Ramarao	srinivasank@systechusa.com	Business Intelligence Group	Sr. Business Intelligence Analyst
52	E-IN1692	Ravali Pathinti	ravalip@systechusa.com	Data Engineering	Senior Software Engineer
53	E-IN1699	Karthikeyan Kamalakannan	karthikeyank@systechusa.com	Customer oriented - Migration Engineering	Trainee
54	C-US9155	Swathi Janagam	swathij@systechusa.com	Practices	Visualization Engineer
55	E-IN1675	Doniya Meena Muthukumar	doniyam@systechusa.com	Practices - Business Analytics	Trainee
56	E-IN1680	Kalaivani Ravi	kalaivanir@systechusa.com	Practices - Data Engineering	Trainee
57	E-IN1686	Sanjay Komala	sanjayk@systechusa.com	Practices - Data Engineering	Trainee
58	E-IN1538	Abishek Prithivi Kumar	abishekp@systechusa.com	Practices - Data Engineering	Consultant
59	E-IN1178	Alafia Yusuf Fidvi	alafiay@systechusa.com	Customer Oriented - PMO & Delivery	Project Manager
60	E-IN1620	Ananya Seshadri Ravi	ananyas@systechusa.com	Practices - Business Analytics	Consultant
61	E-IN1616	Anbarasan Gunasekaran	anbarasang@systechusa.com	Customer Oriented - Marketing & Lead Generation	Marketing Lead 
62	E-IN1539	Anju Ajay	anjua@systechusa.com	Practices - Business Analytics	Consultant
63	E-IN1034	Anupama Umapathi	anupamau@systechusa.com	Practices - Business Analytics	Lead
64	E-IN1310	Aravindhan Veerabathiran	aravindhanv@systechusa.com	Practices - Business Analytics	Consultant
65	E-IN1009	Deepa Namashivayam	deepan@systechusa.com	Practices - Data Engineering	Senior Consultant
66	E-IN1411	Divya Kallinayakana Halli Venkatesha	divyak@systechusa.com	Practices - Business Analytics	Senior Consultant
67	E-IN1495	Durga Sravani Karempudi	durgak1@systechusa.com	Products - Product Engineering	Product Engineer
68	E-IN1180	Lokesh Kesavamurthy	lokeshk@systechusa.com	Practices - Data Engineering	Lead
69	E-US0431	Rathnam Kandhadai Chandrasekaran	rathnamc@systechusa.com	Business Intelligence Group	BI Architect
70	E-US0435	Roger Barker	rogerb@systechusa.com	Business Intelligence Group	Principal
71	E-US0491	Rohit Kalita	RohitK@systechusa.com	Practices - Data Engineering	Team Lead
72	E-IN1020	Santhananthan Govindaswamy	santhananthang@systechusa.com	Customer Oriented - PMO & Delivery	Project Manager
73	E-IN1553	Saravanakumar Murugan	saravanakumarm@systechusa.com	Practices - Data Engineering	Consultant
74	E-IN1338	Seenuvikash Nagarajan	seenuvikashn@systechusa.com	Practices - Data Engineering	Consultant
75	E-IN1605	Shrija Sambhavi Damodharan Venkatesan	Shrijas@systechusa.com	Practices - Business Analytics	Consultant
76	E-IN1623	Subashini Murugan	subashinim@systechusa.com	Practices - Business Analytics	Consultant
77	E-IN1143	Sujitha Eswaran	sujithae@systechusa.com	Practices - Data Engineering	Senior Consultant
78	E-IN1482	Swati Venkatesh	swativ@systechusa.com	Customer Oriented - PMO & Delivery	Project Manager
79	E-IN1290	Thinesh Ram Narayanan	thineshn@systechusa.com	Practices - Data Engineering	Consultant
80	E-IN1503	Upendra Reddy Mekala	upendram@systechusa.com	Practices - Business Analytics	Senior Consultant
81	E-IN1601	Viswanathan Ravichandran	viswanathanr@systechusa.com	Customer Oriented - Marketing & Lead Generation	Marketing Specialist
82	E-IN1609	Yuvarani Ganesan	yuvaranig@systechusa.com	Practices - Business Analytics	Senior Consultant
83	E-IN1717	Abdur Razack Shajahan	abdurs@systechusa.com	Practices - L&D	Trainee
84	E-IN1719	Amuthanilavan Rajendran	amuthanilavanr@systechusa.com	Practices - L&D	Trainee
85	E-IN1722	Gowtham Arumugam Krishnamoorthy	gowthama1@systechusa.com	Practices - L&D	Trainee
86	E-IN1730	Meena Prabakaran	meenap1@systechusa.com	Practices - L&D	Trainee
87	E-IN1732	Mohithkannan Muthukumar	mohithkannanm@systechusa.com	Practices - L&D	Trainee
88	E-IN1734	Padmapriya Antony Selvaraj	padmapriyaa@systechusa.com	Practices - L&D	Trainee
89	E-IN1737	Ratheeshwar Raja	ratheeshwarr@systechusa.com	Practices - L&D	Trainee
90	E-IN1740	Sridashvin Vishal Sivakumar	sridashvins@systechusa.com	Practices - L&D	Trainee
91	E-IN1713	Praveen Kumar Valmiki	praveenv@systechusa.com	Practices - Business Analytics	Senior Consultant
92	C-US9157	Anu Umadevi Karthikesan	anuk@systechusa.com	Data Visualization	Data Visualization Engineer
93	E-IN1665	Naveenkumar Mohan Raj	naveenkumarm@systechusa.com	Practices - Business Analytics	Senior Consultant
94	E-IN1308	Abinaya Senthilkumar	abinayas@systechusa.com	Practices - Data Engineering	Consultant
95	E-IN1604	Aditya Gollapudi	adityag@systechusa.com	Customer Oriented - Enterprise Architecture	Vice President, Enterprise Architect
96	E-IN1432	Ajay Deva	ajayp@systechusa.com	Practices - Data Engineering	Software Engineer
97	E-IN1136	Alima Afrose Shahul Hameed	alimas@systechusa.com	Practices - Data Engineering	Lead
98	E-IN0711	Anand Thirurangaruban	anandt@systechusa.com	Products - Product Engineering	Product Manager
99	E-IN1607	Anuradha Achutha	anuradhaa@systechusa.com	Practices - Business Analytics	Senior Consultant
100	E-US0423	Arun Rajarajan	ArunR@systechusa.com	Business Intelligence Group	Business Intelligence Analyst
101	E-IN1504	Ashwin Khanna Boopathi Kannan	ashwinb@systechusa.com	Practices - Data Engineering	Consultant
102	E-IN1499	Ashwin Venkatramana Mathivanan	ashwinm@systechusa.com	Customer Oriented - Sales	Account Manager
103	E-IN1370	Balaji Loganathan	balajil@systechusa.com	Practices - Data Engineering	Senior Consultant
104	E-IN1505	Bala Kumar Ravi Kumar	balar1@systechusa.com	Practices - Data Engineering	Senior Consultant
105	E-IN1032	Bharanidaran Gunasekaran	bharanidarang@systechusa.com	Practices - Data Engineering	Lead
106	E-IN1097	Bharath Thangaraj	bharatht@systechusa.com	Customer Oriented - PMO & Delivery	Senior QA Lead
107	E-IN1471	Bharath Venkatesan	bharathv@systechusa.com	Support - MIS	Desktop Support Engineer
108	E-US0313	Binipal Wadhwa	BinipalW@systechusa.com	Business Intelligence Group	Business Intelligence Analyst
109	E-IN1122	Chandrasekar Maya Prakash	chandrasekarm@systechusa.com	Practices - Data Visualization	Senior Software Engineer
110	E-IN1264	Fleming Jesuraja	flemingj@systechusa.com	Practices - Data Engineering	Senior Consultant
111	E-IN1487	Gayathri Kalaiselvan	gayathrik@systechusa.com	Support - HR	Executive  Human Resource
112	E-IN1526	Gokulnath Mani	gokulnathm@systechusa.com	Practices - AI/ML	Junior Data Scientist
113	E-US0476	Harish Kumar Gazula	harishg@systechusa.com	Business Intelligence Group	Sr. Data Architect
114	E-IN1542	Haritha Anduri	harithaa@systechusa.com	Practices - Data Engineering	Consultant
115	E-IN1543	Harrivarshan Ravi	harrivarshanr@systechusa.com	Practices - Data Engineering	Senior Consultant
116	E-IN1209	Jagan Nagarajan	jagann@systechusa.com	Products - Product Engineering	Lead Designer
117	E-IN1441	Jahnavi Asokan	jahnavia@systechusa.com	Practices - Data Engineering	Consultant
118	E-IN1212	Jeffrey Shelton Daniel	jeffreyd@systechusa.com	Practices - Data Engineering	Senior Consultant
119	E-US0360	John Bohls	JohnB@systechusa.com	Sales	Account Executive
120	E-IN1544	Kalaiselvan Jayavel	kalaiselvanj@systechusa.com	Practices - Business Analytics	Consultant
121	E-IN1594	Karthick Sampath	karthicks@systechusa.com	Practices - Business Analytics	Lead
122	E-IN1563	Karthik Dadi	karthikd@systechusa.com	Products - Gen AI	Product Engineer
123	E-IN1511	Karunakar Sirimisetti	karunakars@systechusa.com	Practices - Business Analytics	Consultant
124	E-IN1619	Kiranya Chandrasekaran	kiranyac@systechusa.com	Customer Oriented - Marketing & Lead Generation	Marketing Lead
125	E-IN1204	Kranthi Kumar Kattala	kranthik@systechusa.com	Practices - Data Engineering	Consultant
126	E-IN1493	Manan Shukla	manans@systechusa.com	Practices - Business Analytics	Senior Consultant
127	E-IN1324	Manikandan Rajmohan	manikandanr@systechusa.com	Practices - Data Engineering	Consultant
128	E-IN1681	Muthukkani Muthumurugan	muthukkanim@systechusa.com	Practices - Business Analytics	Trainee
129	E-IN1587	Nalapriya Dharmalingam	nalapriyad@systechusa.com	Practices - Data Engineering	Senior Consultant
130	E-IN1548	Narendra Pedakoleme	narendrap@systechusa.com	Practices - Data Engineering	Consultant
131	E-INC0034	Naveenkumar Mohan	naveenm@systechusa.com	Customer Oriented - Business Domain	Senior Architect
132	E-US0277	Rajesh Kumar Narasimhalu Damodharan	ndrajesh@systechusa.com	Business Intelligence Group	Director - Information Systems
133	E-US0479	Prakaash Mahalingam	prakaashm@systechusa.com	Business Intelligence Group	Business Intelligence Analyst
134	E-IN0822	Prapanjan Subramaniyan	prapanjans@systechusa.com	Support - Finance	Manager - Finance
135	E-IN1454	Prasad Murugesan	prasadm@systechusa.com	Practices - Data Engineering	Consultant
136	E-IN1549	Praseetha Francis	praseethaf@systechusa.com	Products - Product Engineering	Product Engineer
137	E-IN1479	Prathmesh Deshmukh	prathmeshd@systechusa.com	Customer Oriented - Marketing & Lead Generation	Inside Sales Lead
138	E-US0464	Priya Irudayaraj	priyai@systechusa.com	Business Intelligence Group	Business Analyst
139	E-IN1298	Sabarinathan Raja	sabarinathanr@systechusa.com	Practices - AI/ML	Junior Data Scientist
140	E-IN1638	Sai Jithender Reddy Alla	saia1@systechusa.com	Customer Oriented - Marketing & Lead Generation	Inside Sales Executive
141	E-IN0338	Samuel Davidson Rajkumar Lenin Jacob	SamuelL@systechusa.com	Practices - Data Engineering	Manager, Data Engineering Practice
142	E-IN1552	Santosh Prakash Naidu Yenugula	santoshy@systechusa.com	Practices - Data Engineering	Consultant
143	E-IN0778	Saravana Yokesh Rajendran	SaravanaR@systechusa.com	Practices - Data Engineering	Lead
144	E-IN1641	Satyam Chaurasiya	satyamc@systechusa.com	Practices - Data Engineering	Senior Consultant
145	E-IN1240	Shobha Katuru	shobhak@systechusa.com	Practices - Data Engineering	Consultant
146	E-IN1400	Siddharth Korakottai Rajakumar	siddharthk@systechusa.com	Practices - Business Analytics	Consultant
147	E-IN0687	Sivakami Murugan	sivakamim@systechusa.com	Practices - Data Engineering	Lead
148	E-US9142	Siva Naga Pavan Yalavarthi	sivay@systechusa.com		
149	E-US0427	Soumitra Sankar Mitra	soumitras@systechusa.com	Business Intelligence Group	Business Intelligence Analyst
150	E-IN0603	Sridevi Muppala	SrideviM@systechusa.com	Support - HR	Senior Manager - HR
151	E-IN1109	Srinivasan Paramasivam	srinivasanp@systechusa.com	Practices - Data Engineering	Lead
152	E-US0454	Srinivasan Raajagopal	srinivasanr@systechusa.com	Business Intelligence Group	Principal Architect
153	E-IN0673	Sunil Kumar	Sunila@systechusa.com	Products - Product Engineering	Vice President - Product Engineering
154	E-IN1642	Thamarai Chandrasekaran	thamaraic@systechusa.com	Customer Oriented - Marketing & Lead Generation	Marketing Assistant
155	E-IN1559	Tharunkumar Purushothaman	tharunp1@systechusa.com	Practices - Data Engineering	Consultant
156	E-US0471	Vasanth Kanna Anandan	vasantha1@systechusa.com	Business Intelligence Group	Business Intelligence Analyst
157	E-IN1157	Velayutham Sathayan	velayuthams@systechusa.com	Practices - Data Engineering	Senior Consultant
158	E-US0370	Venkatesan Muthusamy	venkatesanm@systechusa.com	Business Intelligence Group	Senior Software Developer
159	E-IN1342	Venkatesh Kollana	venkateshk1@systechusa.com	Practices - Data Engineering	Senior Consultant
160	E-IN1571	Vigneshwar Agathariruppu Pugalendhi	VigneshwarA@systechusa.com	Practices - Data Engineering	Senior Technical Lead
161	E-IN1430	Vijay Kumaraswamy Lagudu	vijayl@systechusa.com	Products - Gen AI	Product Engineer
162	E-IN1591	Vimaladevi Pandiarajan	vimaladevip@systechusa.com	Practices - L&D	Lead
163	E-IN1624	Vinod Sampath	vinods@systechusa.com	Practices - AI/ML	Junior Data Scientist
164	E-IN1646	Ajjeya Midhuren Akshayadharmar	ajjeyaa@systechusa.com	Practices - Data Engineering	Associate
165	E-IN1647	Aravind Shankar Sivanathan	aravinds@systechusa.com	Practices - Data Engineering	Associate
166	E-IN1648	Bharath Pugazhendhi	bharathp@systechusa.com	Practices - Data Engineering	Associate
167	E-IN1644	Hari Vemanaboina	hariv@systechusa.com	Practices - Business Analytics	Lead
168	E-IN1650	Jose Selvam Harries	joseh@systechusa.com	Practices - Data Engineering	Associate
169	E-IN1651	Manikandan Sivakumar	manikandans1@systechusa.com	Practices - Data Engineering	Associate
170	E-US0432	Craig Scott Gittelman	craigg@systechusa.com	Sales	Director-Sales & Analytics
171	E-IN0920	Devi Govindan	devig@systechusa.com	Practices - Data Engineering	Senior Consultant
172	E-IN1125	Kathiravan Ramalingam Bhuvaneswari	kathiravanr1@systechusa.com	Practices - Data Engineering	Senior Consultant
173	E-IN1445	Leando Iruthayaraj	leandoi@systechusa.com	Practices - Data Engineering	Senior Consultant
174	E-IN0911	Madhavan Sundarajan Sourirajan	madhavans@systechusa.com	Customer Oriented - Business Domain	Head, Business Analysis & Data Visualization
175	E-IN1615	Muralidharan Srinivasan	muralidharans@systechusa.com	Customer Oriented - Enterprise Architecture	UX Lead
176	E-US0477	Pradeep Panner Selvam	pradeepp@systechusa.com	Business Intelligence Group	Business Intelligence Analyst
177	E-IN0776	Ram Teja Yerrapothu	RamY@systechusa.com	Customer Oriented - Enterprise Architecture	Architect
178	E-IN1282	Sahana Holenarsipur Rajashetty	sahanar@systechusa.com	Practices - Data Engineering	Consultant
179	E-IN1626	Sanjaykanna Kothandaraman	sanjaykannak@systechusa.com	Support - MIS	Desktop Support Trainee
180	E-IN1397	Santhosh Srinivasan	santhoshs@systechusa.com	Practices - Data Engineering	Senior Consultant
181	E-IN1286	Saravanan Chokkalingam	saravananc@systechusa.com	Practices - Data Engineering	AI Senior Consultant
182	E-IN1496	Sathish Pebbili	sathishp@systechusa.com	Products - Product Engineering	Product Engineer
183	E-IN1422	Seethalakshmi Subramanian	seethalakshmis@systechusa.com	Customer Oriented - Enterprise Architecture	Technology Specialist
184	E-IN0865	Shanmuga Vadivel Manoharan	shanmugam@systechusa.com	Practices - Data Engineering	Data Engineering Solutions Lead
185	E-IN1199	Sudhakar Veeramreddy	sudhakarv@systechusa.com	Practices - Business Analytics	Senior Consultant
186	E-IN1533	Thinesh Kumar Subramaniyan	thineshs@systechusa.com	Customer Oriented - Enterprise Architecture	Senior Technical Lead
187	E-US0129	Yusuf GulamHussain	YusufG@systechusa.com	Marketing	Chief Technology officer
188	E-US0490	Yuvaraj Sundarraj	yuvarajs1@systechusa.com	Business Intelligence Group	Business Intelligence Analyst
189	E-IN0641	Dheepan Padmanaban	DheepanP@Systechusa.com	Products - Product Engineering	Product Manager
190	E-IN1649	Dhevesh Babu Chandrakala	dheveshb@systechusa.com	Practices - Data Engineering	Associate
191	E-IN1716	Aakash Duraisamy	aakashd@systechusa.com	Practices - L&D	Trainee
192	E-IN1721	Christopher Samuel Stanley Raj	christophers@systechusa.com	Practices - L&D	Trainee
193	E-IN1724	Janani Ravi	jananir1@systechusa.com	Practices - L&D	Trainee
194	E-IN1731	Mohamed Aslam Mohamed Eliyas	mohamedm@systechusa.com	Practices - L&D	Trainee
195	E-IN1733	Monish Thirulogachandran	monisht@systechusa.com	Practices - L&D	Trainee
196	E-US9164	Padmaja Manupati	Padmajam@systechusa.com	Practices - Data Engineering	Consultant
197	E-IN1743	Vaishnavi Muthukrishnan	vaishnavim@systechusa.com	Practices - L&D	Trainee
198	E-IN1702	Arunodhaya Rajan Selvanathan	arunodhayas@systechusa.com	Practices - Data Engineering	Consultant
199	E-IN1697	Jagadeesh Arumugam	jagadeesha@systechusa.com	Customer oriented - Migration Engineering	Trainee
200	E-IN1700	Krithika Guruswamy	krithikag@systechusa.com	Practices - Business Analytics	Senior Consultant
201	E-IN1701	Sathiya Sundari Vijayaraj	sathiyav@systechusa.com	Practices - L&D	L&D Coordinator
202	C-US9154	Rambabu Sadam	rambabus@systechusa.com	Practices	DevOps Engineer
203	E-IN1707	Ramachandra Chakali	ramachandrac@systechusa.com	Practices - Data Engineering	Senior Consultant
204	E-IN1306	Ajay Kumar Vijaya Kumar Rao	ajayv@systechusa.com	Customer Oriented - PMO & Delivery	Process Lead
205	E-IN1523	Akshaya Pradeepkumar	akshayap1@systechusa.com	Practices - Data Engineering	Senior Consultant
206	E-IN1018	Anish Aruldasan	anisha@systechusa.com	Support - HR	Senior Executive - Recruitment
207	E-CA002	Anitha Mohanraj	anitham@systechusa.com	Business Intelligence Group	Business Intelligence Analyst
208	E-IN1630	Aravind Muralikrishnan	aravindm@systechusa.com	Practices - Business Analytics	Senior Consultant
209	E-IN1090	Arjunan Krishnaswami	arjunank@systechusa.com	Customer Oriented - PMO & Delivery	Delivery Manager
210	E-US0101	Arun Gollapudi	arun@systechusa.com	Management	CEO
211	E-IN1106	Arun Karnan	arunk@systechusa.com	Support - Finance	Senior Executive - Finance
212	E-US0223	Bala Varadarajan	bala@systechusa.com	Management	COO
213	E-US0385	Bharani Krishna Baratam	bharanib@systechusa.com	Business Intelligence Group	Senior Software Developer
214	C-US9110	Bharath Chowhan Korra	bharathc@systechusa.com	Resource Management Group	Consultant
215	E-IN1507	Bharathwaj Sekar	bharathwajs@systechusa.com	Practices - Business Analytics	Consultant
216	E-IN1313	Bibisha Manikandan Beenakumari	bibisham@systechusa.com	Practices - Data Engineering	Consultant
217	E-IN0756	Cyril Kumar Selvaraj	cyrils@systechusa.com	Customer Oriented - Enterprise Architecture	Architect
218	E-IN1492	Deeban Kiishore Rajkumar	deebanr@systechusa.com	Practices - Business Analytics	Consultant
219	E-IN1017	Dharanidharan Lakshmanan	dharanidharanl@systechusa.com	Customer Oriented - PMO & Delivery	Delivery Manager
220	E-IN1081	Dharmender	dharmenderh@systechusa.com	Practices - Data Engineering	Lead
221	E-US0482	Dinesh Sethuramalingam Veerasamy	DineshS@systechusa.com	Business Intelligence Group	Business Intelligence Analyst
222	E-IN0954	Dinesh Kumar Sowrirajan	dineshs1@systechusa.com	Practices - Data Engineering	Senior Technical Lead
223	E-IN1572	Divyalakshmi Mohan Das	divyalakshmim@systechusa.com	Support - Finance	Executive - Finance
224	E-IN0380	Ejilson Nelson	EjilsonN@systechusa.com	Support - MIS	Manager - System Administration
225	E-IN1137	Gandhi Maheswari Kannan	gandhik@systechusa.com	Practices - Data Engineering	Consultant
226	E-IN0267	Ganesh Pandian Subramani	GaneshP@systechusa.com	Support - Operations	Assistant Manager - Admin
227	E-IN1248	Gokul Prasad Subramani	gokuls@systechusa.com	Practices - Business Analytics	Lead
228	E-US0463	Gokula Krishnan Vasudevan	gokulv@systechusa.com	Business Intelligence Group	BI Architect – Visualization
229	E-IN1621	Gowtham Prabhakaran Ravichandaran	gowthamr@systechusa.com	Practices - Business Analytics	Consultant
230	E-IN1438	Hariharan Arasu	hariharana@systechusa.com	Practices - Data Engineering	AI Senior Consultant
231	E-US0406	Hari Prashath Neelakanda Lakshumanan	harin@systechusa.com	Business Intelligence Group	Architect
232	E-IN1426	Harish Babu Ramisetty	harishr@systechusa.com	Practices - Data Engineering	Consultant
233	E-IN0738	Indira Kumar Kanniyappan	indirak@systechusa.com	Support - Operations	Senior Executive - Admin & Travel
234	E-IN1424	Jaffer Shathik Abdul Kadher	jaffera@systechusa.com	Practices - Business Analytics	Senior Consultant
235	E-IN0747	Jaganathan Ramakrishnan	JaganathanR@systechusa.com	Practices - Data Engineering	Senior Technical Lead
236	E-IN1442	Joel Kunjachan Reju	joelr@systechusa.com	Practices - Data Engineering	Consultant
237	E-IN1083	Kamalesh Thiyagarajan	kamalesht@systechusa.com	Practices - Data Engineering	Lead
238	E-IN1498	Kanaga Gayathri Chandran	kanagac@systechusa.com	Customer Oriented - Enterprise Architecture	Data Engineering Solutions Lead
239	E-IN1134	Karan Nambiar	karann@systechusa.com	Customer Oriented - Sales	Vice President, International Sales
240	E-UA0011	Karthikeyan Panayancheri Srinivasan	karthikeyanp@systechusa.com	Practices - Data Engineering	Senior Technical Lead
241	E-IN1228	Kartikeya Gupta Alapati	kartikeyaa@systechusa.com	Practices - Data Engineering	Consultant
242	E-IN1415	Kavivanan Kumar	kavivanank@systechusa.com	Practices - Data Engineering	Senior Consultant
243	E-IN0298	Keerthana Venkatesan	Keerthanav@systechusa.com	Practices - Support-CSO	Vice President - Customer Success
244	E-IN1323	Kiyokson Thiraviaraj	kiyoksont@systechusa.com	Practices - Data Engineering	Consultant
245	E-IN1512	Likith Saikumar Saparam	likiths@systechusa.com	Practices - Business Analytics	Consultant
246	E-IN1633	Maheswara Moorthy Jagadeesan	maheswaraj@systechusa.com	Products - Product Engineering	Senior Software Engineer
247	E-US0450	Manivannan Jayaraman	manivannanj@systechusa.com	Business Intelligence Group	Business Intelligence Architect
248	E-IN1547	Maziha Salih	mazihas@systechusa.com	Practices - Data Engineering	Consultant
249	E-IN0310	Meena Palaniappan	Meenap@systechusa.com	Customer Oriented - Enterprise Architecture	Architect
250	E-IN0758	Mohammed Syed Ibrahim Moideen Basha	mohammedm@systechusa.com	Support - MIS	Senior System Administrator
251	E-IN1618	Musthafa Ahamed Abdul Rahim	musthafaa@systechusa.com	Customer Oriented - Marketing & Lead Generation	Lead Generation Executive
252	E-IN0611	Naveen Chandra Pellur	NaveenP@systechusa.com	Practices - Data Engineering	Lead
253	E-IN1525	D Nitesh	niteshd@systechusa.com	Practices - Data Engineering	Senior Consultant
254	E-US0487	Nivetha Sundaresan	NivethaS@systechusa.com	Data Engineering	Team Lead
255	E-IN1599	Pooja Sharma	poojas@systechusa.com	Practices - Business Analytics	Senior Consultant
256	E-IN1514	Prabhash Reddy Kanala	prabhashk@systechusa.com	Practices - Business Analytics	Consultant
257	E-IN1516	Praveen Balaji Kumararathinam Vasan	praveenk@systechusa.com	Practices - Data Engineering	Consultant
258	E-IN1455	Praveenkumar Venkatesan	praveenkumarv@systechusa.com	Practices - Data Engineering	Senior Consultant
259	E-US0470	Quinton Keshavan Ramaswamy	quintonr@systechusa.com	Business Intelligence Group	Jr. Data Scientist
260	E-IN0839	Rachel Zachariah	rachelz@systechusa.com	Practices - Business Analytics	Senior Consultant
261	E-IN1330	Rahul Kumar Padma Deepa	rahulk@systechusa.com	Practices - Data Engineering	Consultant
262	E-IN0503	Raja Bala Shankari Murugesan	rajam@systechusa.com	Customer Oriented - Enterprise Architecture	Architect
263	E-IN1569	Raja Hussain Saheb Syed	rajas2@systechusa.com	Practices - Data Engineering	Senior Consultant
264	E-IN1056	Ramakrishnan Jayachandiran	ramakrishnanj@systechusa.com	Practices - Business Analytics	Lead
265	E-IN1069	Ramanjaneya Reddy Sannapureddy	ramanjaneyas@systechusa.com	Practices - Data Engineering	Senior Consultant
266	E-IN1393	Rambabu Gorle	rambabug@systechusa.com	Practices - Data Engineering	Consultant
267	E-IN1332	Riplan Ahi Loyola	riplanl@systechusa.com	Practices - Business Analytics	Consultant
268	E-IN0752	Sabari Giridhar Panner Selvam	SabariP@systechusa.com	Practices - Data Engineering	Lead
269	E-IN1031	Sam Cibhi Chakravarthy Kathissa Mohun	samc@systechusa.com	Support - HR	Senior Lead - Recruitment
270	E-IN0815	Samuel George	samuelg@systechusa.com	Support - HR	Assistant Manager - HR
271	E-IN1337	Sanjana Priya Mandli	sanjanam@systechusa.com	Practices - Data Engineering	Consultant
272	E-IN0688	Sneha Bhaskar	snehab@systechusa.com	Practices - Business Analytics	Lead
273	E-IN1340	Soma Sai Pavan Kavuru	somak@systechusa.com	Practices - Data Engineering	Consultant
274	E-IN1643	Sree Sagana Balakrishnan	sreeb@systechusa.com	Practices - Business Analytics	Senior Consultant
275	E-IN1639	Srimugunthan Srinivasan	srimugunthans@systechusa.com	Products - Product Engineering	Product Cloud Engineer
276	E-UA0009	Srini Ramaswamy	srini@systechusa.com	Management	Co-Founder & CEO International
277	E-IN1622	Srinivasaganesh Arumugam Krishnamoorthy	srinivasaganesha@systechusa.com	Practices - Business Analytics	Consultant
278	E-IN1611	Srivishnu Kalyani Venkatesan	srivishnuk@systechusa.com	Customer Oriented - Enterprise Architecture	Architect
279	E-IN1464	Sundar Murugesan	sundarm1@systechusa.com	Practices - Data Engineering	Senior Consultant
280	E-US0304	Suresh Kumar Srinivasan	SureshkumarS@systechusa.com	Finance	Controller & Director Operations
281	E-US0462	Sushovan Mandal	sushovanm@systechusa.com	Business Intelligence Group	Business Intelligence Architect
282	E-IN1414	Vaishnavi Gollapudi	vaishnavig@systechusa.com	Customer Oriented - Marketing & Lead Generation	Director - Marketing
283	E-IN1465	Vamsi Krishna Addagalla	vamsia@systechusa.com	Practices - Data Engineering	Senior Consultant
284	E-IN1467	Vignesh Pathapati	vigneshp1@systechusa.com	Products - Gen AI	Product Engineer
285	E-IN1627	Vikash Kumar Chakkravarthi	vikashc@systechusa.com	Practices - Business Analytics	Consultant
286	E-US0244	Walter Aceituno	WAceituno@systechusa.com	Networking	Network - Manager
287	E-IN1468	Yuva Ratnam Gubbala	yuvag@systechusa.com	Practices - Business Analytics	Senior Consultant
288	C-US9137	Md. Rashid Ahmed	rashida@systechusa.com		
289	E-US0481	Vishal Praanesh Kole Purushotham	vishalp@systechusa.com	Business Intelligence Group	Business Intelligence Analyst
291	E-IN1653	Ranjith Rajendran	ranjithr@systechusa.com	Practices - Data Engineering	Associate
292	E-IN1654	Siva Prakash Selvaraj	sivas2@systechusa.com	Practices - Data Engineering	Associate
293	E-IN1661	Ajith Khan Zahir Hussain	ajithz@systechusa.com	Practices - Business Analytics	Senior Consultant
294	E-UA0006	Ramcharan Bala Narasimhan	RamcharanB@systechmena.com	Enterprise Architecture	Architect
295	E-US0485	Prashant Natarajan	prashantn@systechusa.com		VP - Data Analytics & AI
296	E-SG001	Sruthi Sridhar	sruthis@systechsg.com	Marketing	Data Analyst
297	E-IN1656	Asifbasha Sillarbasha	asifbashas@systechusa.com	Support - MIS	Desktop Support Trainee
298	E-INC0035	Rahul Balaji	rahulb@systechusa.com	Practices - Data Engineering	Senior Consultant
299	E-IN1698	Jeya Vaarshini Subramanian	jeyas@systechusa.com	Customer oriented - Migration Engineering	Trainee
300	E-IN1692	Manibharathi Vijayakumar	manibharathiv@systechusa.com	Practices - Business Analytics	Associate
301	E-IN1693	Sai Varunan Ezhilraj	saie@systechusa.com	Practices - Business Analytics	Consultant
302	E-IN1703	Jelsi Alishiya Arulraj	jelsia@systechusa.com	Practices - Business Analytics	Consultant
303	E-IN1706	Chennakesava Gudipalli	chennakesavag@systechusa.com	Practices - Data Engineering	Senior Lead
304	E-IN1727	Madhan Raj Damodaran	madhand@systechusa.com	Practices - L&D	Trainee
305	E-IN1735	Pavithra Annadurai	pavithraa@systechusa.com	Practices - L&D	Trainee
306	E-IN1738	Saran Mani	saranm@systechusa.com	Practices - L&D	Trainee
307	E-IN1741	Swetha Parthiban	swethap@systechusa.com	Practices - L&D	Trainee
308	E-IN1742	Syed Mohammed Razzuq Syed Ismail Buhari	syeds@systechusa.com	Practices - L&D	Trainee
309	E-IN1659	Tarun Krishnaa Arcot Ramachandran	taruna@systechusa.com	Practices - Business Analytics	Associate
310	C-US9147	Aleksey Odesskiy	aleksey@systechusa.com	Sub-contractor	
311	C-US9146	Krithiga Natarajan	krithigan@systechusa.com	MicroStrategy Developer	Sub-Contractor
312	E-IN1663	Shivraj Shashikant Salunkhe	Shivrajs@systechusa.com	Customer Oriented - Marketing & Lead Generation	Inside Sales Executive
313	I-	Indumathi Swaminathan	Indumathis@systechusa.com		
314	I-	Udhaya Chandrika Kalai Selvan	udhayak@systechusa.com		
315	E-US0483	Surya Thangaraj	suryat@systechusa.com	Visualization	BI Architect
316	E-IN1711	Sandeep Reddy Maramreddy	sandeepm@systechusa.com	Practices - Business Analytics	Lead
317	E-SG002	Venkat Raghavan Rangamani	venkatr@systechusa.com	Sales	Vice President - Data & Analytics (Asia Pacific)
318	E-IN1660	Janakiraman Ramanathan	janakiramanr@systechusa.com	Customer Oriented - PMO & Delivery	Delivery Manager
319	E-UA0005	Nikhila Preethee Ravichandran	NikhilaR@systechmena.com	Enterprise Architecture	Information Technology Consultant
320	E-IN1690	Mahesh Reddy Bommareddy	maheshb1@systechusa.com	Practices - Data Engineering	Senior Consultant
321	I-	Neethu Jayasivan	neethuj@systechusa.com		
322	E-IN0781	Jayaprabakara Vijayamala Natarajan	jayaprabakarav1@systechusa.com	Practices - Data Engineering	Consultant
323	E-IN1720	Arjun Kamuthurai	arjunk@systechusa.com	Practices - L&D	Trainee
324	E-IN1723	Harini Senthilkumaran	harinis@systechusa.com	Practices - L&D	Trainee
325	E-IN1725	Kaviram Sudharajanainar Paramasivan	kaviramp@systechusa.com	Practices - L&D	Trainee
326	E-US9163	Kavya Reddi	kavyar@systechusa.com	Practices - Data Engineering	Consultant
327	E-IN1726	Kishore Sekar	kishores@systechusa.com	Practices - L&D	Trainee
328	E-IN1728	Manoj Balakrishnan	manojb@systechusa.com	Practices - L&D	Trainee
329	E-IN1739	Shrudhi Krishna Thanumurthy	shrudhit@systechusa.com	Practices - L&D	Trainee
330	E-IN1729	Mathesh Vennimalaidas	matheshv@systechusa.com	Practices - L&D	Trainee
331	E-IN1736	Pugazenthi Dhanasekar	pugazenthid@systechusa.com	Practices - L&D	Trainee
332	C-US9148	Komala Balineni	komalab@systechusa.com	Contractor	
333	E-IN1670	Raghav Sandhu	raghavs@systechusa.com	Practices - AI/ML	Junior Data Scientist
334	E-US9161	Chokkalingam Murugappan	chokkalingamm@systechusa.com	Practices - Data Engineering	Senior Consultant
335	C-US9162	Dhayananth Vanitha Senthilkumar	dhayananthv@systechusa.com		
336	E-IN1714	Vivekanandan Manoharan	vivekanandanm@systechusa.com	Practices - Business Analytics	Lead
337	E-IN1744	Nagendra Babu Bommagani	nagendrab@systechusa.com	Practices - Business Analytics	Senior Consultant
338	E-IN1669	Kushal Bhargav	kushalb@systechusa.com	Practices - AI/ML	Junior Data Scientist
339	E-UA0007	Renga Ramanujam Narasimhan	RengaL@systechmena.com	Enterprise Architecture	Information Technology Consultant
340	E-UA0008	Sridhar Ramaswamy	sridharr@systechmena.com	Management	Business Development Manager
341	C-US9152	Carlos Alberto Santos Baca	carloss@systechusa.com	Sub-Contractor	
342	E-IN1664	Sharmilaa Ramakrishnan	sharmilaar@systechusa.com	Customer Oriented - Marketing & Lead Generation	Marketing Assistant
343	E-US0488	Hemalatha Madras	hemalatham@systechusa.com		Senior Database administrator
344	C-US9159	Swathi Boosi	swathib@systechusa.com		
345	E-IN1671	Athish Ramu Rajeshwari	athishr@systechusa.com	Practices - Business Analytics	Senior Consultant
346	E-IN1683	Pramoth Arul	pramotha@systechusa.com	Practices - Business Analytics	Trainee
347	E-IN1674	Chandrakhanth Kumaramani	chandrakhanthk@systechusa.com	Practices - Data Engineering	Trainee
348	E-IN1676	Ebron Stalin	ebrons@systechusa.com	Practices - Data Engineering	Trainee
349	E-IN1678	Jaya Sri Nagarajan	jayan@systechusa.com	Practices - Data Engineering	Trainee
350	E-IN1687	Sri Lalitha Devi Ranganadham	srir1@systechusa.com	Practices - Data Engineering	Trainee
351	E-IN1688	Surya Prakash Bachu	suryab@systechusa.com	Practices - Business Analytics	Trainee
352	I-INT114	Shrreya Ravichandran	shrreyar@systechusa.com	HR	Intern
353	E-IN1677	Jaikumar Sivakumar	jaikumars@systechusa.com	Practices - Data Engineering	Trainee
354	E-IN1682	Pavithra Rajan	pavithrar@systechusa.com	Practices - Business Analytics	Trainee
355	E-IN1684	Praveen Kumar MahendiraKumar	praveenm@systechusa.com	Practices - Business Analytics	Trainee
356	E-IN1685	Ramakrishnan Ramesh	ramakrishnanr1@systechusa.com	Practices - Data Engineering	Trainee
357	E-IN1694	Aakash Jayaprakash	aakashj@systechusa.com	Customer oriented - Migration Engineering	Trainee
358	E-IN1691	Kesavan Dhanasekaran	kesavand@systechusa.com	Practices - Data Engineering	Consultant
359	E-IN1704	Gowthami Rompalli	gowthamir@systechusa.com	Practices - Data Engineering	Lead
360	E-IN1705	Swetha Chandrasekaran	swethac@systechusa.com	Customer oriented - Marketing & Lead Generation	Digital Marketing Specialist
361	E-IN1709	Govardhan Shanmugam	govardhans@systechusa.com	Data Visualization	Associate Software Engineer 
362	E-IN1746	Inicosmith Sugirthalalraj	inicosmiths@systechusa.com	Data Engineering	Lead
363	E-IN1745	Priya Prakash	priyap@systechusa.com	Practices - L&D	Associate 
364	C-US9166	Prakash Thota	prakasht@systechusa.com		
365	I-	Deepika Mookan Krishnamoorthy	deepikam@systechusa.com	Intern	HR
366	I-001	Pranav Rao	pranavr@systechusa.com	Practices - L&D	intern
290	E-IN1645	Abdur Rahman Mohamed Hanifa	abdurm@systechusa.com	Products - Gen AI	Product Engineer
367	EMP001	Test User	test@test.com		`;

  // Parse lines
  const lines = rawData.trim().split('\n');
  const parsedEmployees = lines.map((line) => {
    const parts = line.split('\t');
    const employeeCode = parts[1]?.trim() || '';
    const fullName = parts[2]?.trim() || '';
    const email = parts[3]?.trim() || '';
    const deptName = parts[4]?.trim() || '';
    const desigName = parts[5]?.trim() || '';

    // Split name into first and last name
    const nameParts = fullName.split(' ');
    const firstName = nameParts[0] || '';
    const lastName = nameParts.slice(1).join(' ') || '';

    // Unique user ID
    const cleanCode = employeeCode.toLowerCase().replace(/[^a-z0-9]/g, '-');
    const id = `user-${cleanCode || Math.random().toString(36).substr(2, 9)}`;

    // Country selection
    let countryId = 'country-us';
    if (employeeCode.includes('IN')) countryId = 'country-in';
    else if (employeeCode.includes('CA')) countryId = 'country-ca';
    else if (employeeCode.includes('SG')) countryId = 'country-sg';
    else if (employeeCode.includes('AE') || employeeCode.includes('UA')) countryId = 'country-ae';

    // Department selection
    let departmentId = 'dept-practices'; // Default fallback
    if (deptName) {
      let deptCode = deptName.toUpperCase().replace(/[^A-Z0-9]/g, '_').replace(/_+/g, '_');
      if (deptCode.endsWith('_')) deptCode = deptCode.slice(0, -1);
      if (deptCode.startsWith('_')) deptCode = deptCode.slice(1);
      
      // Handle known duplicate casing adjustments
      if (deptCode === 'SUB_CONTRACTOR' && deptName === 'Sub-Contractor') {
        deptCode = 'SUB_CONTRACTOR_1';
      }
      if (deptCode === 'CUSTOMER_ORIENTED_MARKETING_LEAD_GENERATION' && deptName === 'Customer oriented - Marketing & Lead Generation') {
        deptCode = 'CUSTOMER_ORIENTED_MARKETING_LEAD_GENERATION_1';
      }
      departmentId = `dept-${deptCode.toLowerCase().replace(/_/g, '-')}`;
    }

    // Designation selection
    let designationId = 'desig-software-engineer'; // Default fallback
    if (desigName) {
      let desigCode = desigName.toUpperCase().replace(/[^A-Z0-9]/g, '_').replace(/_+/g, '_');
      if (desigCode.endsWith('_')) desigCode = desigCode.slice(0, -1);
      if (desigCode.startsWith('_')) desigCode = desigCode.slice(1);
      
      // Handle known duplicates/similar names
      if (desigCode === 'ASSOCIATE' && desigName === 'Associate') {
        // Just use normal
      }
      designationId = `desig-${desigCode.toLowerCase().replace(/_/g, '-')}`;
    }

    // Employment type
    let employmentType: EmploymentType = EmploymentType.FULL_TIME;
    const codeUpper = employeeCode.toUpperCase();
    const desigUpper = desigName.toUpperCase();
    if (codeUpper.startsWith('C-') || desigUpper.includes('CONTRACTOR') || desigUpper.includes('SUB-CONTRACTOR')) {
      employmentType = EmploymentType.CONTRACT;
    } else if (codeUpper.startsWith('I-') || desigUpper.includes('INTERN')) {
      employmentType = EmploymentType.INTERN;
    }

    return {
      id,
      employeeCode,
      firstName,
      lastName,
      displayName: fullName,
      email,
      phone: null,
      employmentType,
      status: EmployeeStatus.ACTIVE,
      joiningDate: new Date('2025-01-01'),
      isActive: true,
      countryId,
      departmentId,
      designationId,
    };
  });

  // Filter out any employees with missing code/name
  const validEmployees = parsedEmployees.filter(emp => emp.employeeCode && emp.displayName);

  for (const user of validEmployees) {
    await prisma.user.upsert({
      where: { employeeCode: user.employeeCode },
      update: user,
      create: user,
    });
  }

  // Seed default Roles mapping
  // Map CEO, COO, and Director of Finance to Admins, others to standard role
  for (const user of validEmployees) {
    if (user.id === 'user-e-in1621') {
      const allRoles = ['role-employee', 'role-delivery-manager', 'role-tmg', 'role-finance', 'role-admin'];
      for (const rId of allRoles) {
        await prisma.userRole.upsert({
          where: {
            userId_roleId: {
              userId: user.id,
              roleId: rId,
            },
          },
          update: {},
          create: {
            userId: user.id,
            roleId: rId,
          },
        });
      }
      continue;
    }

    let roleId = 'role-employee';
    const isCEOOrCOO = user.employeeCode === 'E-US0101' || user.employeeCode === 'E-US0223';
    if (isCEOOrCOO) {
      roleId = 'role-admin';
    } else if (user.designationId.includes('manager') || user.designationId.includes('lead')) {
      roleId = 'role-delivery-manager';
    }

    await prisma.userRole.upsert({
      where: {
        userId_roleId: {
          userId: user.id,
          roleId: roleId,
        },
      },
      update: {},
      create: {
        userId: user.id,
        roleId: roleId,
      },
    });
  }

  console.log(`✓ ${validEmployees.length} Employees and their UserRoles seeded`);
}
