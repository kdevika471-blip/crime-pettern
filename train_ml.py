import pandas as pd
import numpy as np
import joblib
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report

def train_models(data_path='crime_data.csv'):
    print(f"Loading data from {data_path}...")
    try:
        df = pd.read_csv(data_path)
    except FileNotFoundError:
        print(f"Error: {data_path} not found. Please run generate_sample_data.py first.")
        return

    # 1. Preprocessing
    categorical_cols = ['State', 'Crime_Type', 'Victim_Gender', 'Area_Type']
    numeric_cols = ['Year', 'Crime_Severity', 'Population']
    target_col = 'Case_Status'

    encoders = {}
    for col in categorical_cols:
        le = LabelEncoder()
        df[col] = le.fit_transform(df[col])
        encoders[col] = le
        print(f"Encoded {col}")

    # Features and Target
    X = df[categorical_cols + numeric_cols]
    y = df[target_col]
    feature_names = list(X.columns)

    # Split data
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

    # Scaling
    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    X_test_scaled = scaler.transform(X_test)

    # 2. Train Logistic Regression (Baseline)
    print("\nTraining Logistic Regression (Baseline)...")
    lr_model = LogisticRegression()
    lr_model.fit(X_train_scaled, y_train)
    lr_preds = lr_model.predict(X_test_scaled)
    lr_acc = accuracy_score(y_test, lr_preds)
    print(f"Logistic Regression Accuracy: {lr_acc:.2%}")

    # 3. Train Random Forest (Final Model)
    print("\nTraining Random Forest (Final Model)...")
    rf_model = RandomForestClassifier(n_estimators=100, random_state=42)
    rf_model.fit(X_train_scaled, y_train)
    rf_preds = rf_model.predict(X_test_scaled)
    rf_acc = accuracy_score(y_test, rf_preds)
    print(f"Random Forest Accuracy: {rf_acc:.2%}")

    # 4. Save Models and Assets
    assets = {
        'lr_model': lr_model,
        'rf_model': rf_model,
        'scaler': scaler,
        'encoders': encoders,
        'feature_names': feature_names,
        'model_info': {
            'lr_accuracy': lr_acc,
            'rf_accuracy': rf_acc
        }
    }
    
    save_path = 'crime_ml_assets.joblib'
    joblib.dump(assets, save_path)
    print(f"\nAll assets saved successfully to {save_path}")
    print("Integration Ready!")

if __name__ == "__main__":
    train_models()
