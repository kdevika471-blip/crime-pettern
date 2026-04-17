import pandas as pd
import numpy as np

def generate_sample_data():
    states = ["Delhi", "Karnataka", "Odisha", "Haryana", "Rajasthan", "Uttar Pradesh", "Maharashtra", "Gujarat", "Tamil Nadu", "Kerala"]
    crime_types = ["Kidnapping", "Domestic Violence", "Theft", "Burglary", "Murder", "Assault", "Drug Offense", "Fraud", "Cyber Crime", "Robbery"]
    genders = ["Male", "Female", "Child", "Senior Citizen"]
    area_types = ["Urban", "Rural", "Semi-Urban"]
    
    n_samples = 1000
    
    data = {
        'State': np.random.choice(states, n_samples),
        'Year': np.random.choice([2020, 2021, 2022, 2023, 2024, 2025], n_samples),
        'Crime_Type': np.random.choice(crime_types, n_samples),
        'Crime_Severity': np.random.randint(1, 6, n_samples),
        'Victim_Gender': np.random.choice(genders, n_samples),
        'Area_Type': np.random.choice(area_types, n_samples),
        'Population': np.random.randint(100000, 2000000, n_samples),
        'Case_Status': np.random.choice([0, 1], n_samples, p=[0.4, 0.6]) # 1: Solved, 0: Unsolved
    }
    
    df = pd.DataFrame(data)
    df.to_csv('crime_data.csv', index=False)
    print("Sample dataset 'crime_data.csv' generated successfully with 1000 rows.")

if __name__ == "__main__":
    generate_sample_data()
